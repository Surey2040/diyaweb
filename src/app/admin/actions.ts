"use server";

import { count, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { collections, gallery, images, orders, orderStatus, productPhotos, products, reviews, settings } from "@/db/schema";
import { cleanPhone, slugify } from "@/lib/format";
import { storePhoto } from "@/lib/photos";
import { endSession, requireAdmin, tryLogin } from "@/lib/session";

/** `at` changes on every save, so the form can show the message again. */
export type FormState = { error?: string; saved?: string; at?: number };
type Fields = Record<string, FormDataEntryValue>;

const saved = (text = "Saved."): FormState => {
  revalidatePath("/", "layout");
  return { saved: text, at: Date.now() };
};
const failed = (error: string): FormState => ({ error, at: Date.now() });

const id = z.coerce.number().int().positive().max(2 ** 31 - 1);
const text = (max: number) => z.string().trim().max(max);
const photoIds = z.array(z.uuid()).max(12);

function parse<T extends z.ZodType>(schema: T, form: FormData, extra: object = {}): { data: z.output<T> } | { error: string } {
  const result = schema.safeParse({ ...(Object.fromEntries(form) as Fields), ...extra });
  return result.success ? { data: result.data } : { error: result.error.issues[0]?.message ?? "Check the form." };
}

/* ---------- Login ---------- */

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const result = await tryLogin(String(form.get("password") ?? ""));
  if (!result.ok) return failed(result.error ?? "Wrong password.");
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}

/* ---------- Photos ---------- */

export async function uploadPhoto(form: FormData): Promise<{ id: string } | { error: string }> {
  await requireAdmin();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Pick a photo." };
  try {
    return { id: await storePhoto(await getDb(), new Uint8Array(await file.arrayBuffer())) };
  } catch {
    return { error: "This file could not be read as a photo. Use JPG, PNG or WebP." };
  }
}

/** Deletes photo files that nothing shows any more. */
async function dropUnusedPhotos(ids: string[]) {
  if (!ids.length) return;
  const db = await getDb();
  const used = new Set<string | null>(
    (await Promise.all([
      db.select({ id: productPhotos.imageId }).from(productPhotos).where(inArray(productPhotos.imageId, ids)),
      db.select({ id: gallery.imageId }).from(gallery).where(inArray(gallery.imageId, ids)),
      db.select({ id: collections.imageId }).from(collections).where(inArray(collections.imageId, ids)),
    ])).flat().map((r) => r.id),
  );
  const unused = ids.filter((i) => !used.has(i));
  if (unused.length) await db.delete(images).where(inArray(images.id, unused));
}

/* ---------- Orders ---------- */

export async function setOrderStatus(form: FormData): Promise<void> {
  await requireAdmin();
  const input = z.object({ id, status: z.enum(orderStatus.enumValues) }).parse(Object.fromEntries(form));
  await (await getDb()).update(orders).set({ status: input.status }).where(eq(orders.id, input.id));
  revalidatePath("/admin");
}

/* ---------- Dresses ---------- */

const productForm = z.object({
  id: z.literal("").or(id),
  name: text(100).min(1, "Enter the dress name."),
  description: text(2000),
  price: z.string().trim().transform((v, ctx) => {
    const price = v === "" ? 0 : Number(v.replace(/[₹,\s]/g, ""));
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) ctx.addIssue({ code: "custom", message: "Enter the price in whole rupees, like 1250." });
    return price;
  }),
  sizes: text(200).transform((v) => [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 15)),
  collectionId: z.literal("").or(id),
  photos: photoIds.min(1, "Add at least one photo."),
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = parse(productForm, form, { photos: form.getAll("photos") });
  if ("error" in result) return failed(result.error);
  const { id: productId, photos, collectionId, ...rest } = result.data;
  const values = {
    ...rest,
    collectionId: collectionId || null,
    isNew: form.has("isNew"), isBest: form.has("isBest"), inCatalogue: form.has("inCatalogue"), inStock: form.has("inStock"),
  };

  const db = await getDb();
  const removed = await db.transaction(async (tx) => {
    const old = productId ? await tx.select().from(productPhotos).where(eq(productPhotos.productId, productId)) : [];
    const [row] = productId
      ? await tx.update(products).set(values).where(eq(products.id, productId)).returning({ id: products.id })
      : await tx.insert(products).values(values).returning({ id: products.id });
    if (!row) return null;
    await tx.delete(productPhotos).where(eq(productPhotos.productId, row.id));
    await tx.insert(productPhotos).values(photos.map((imageId, position) => ({ productId: row.id, imageId, position })));
    return old.map((p) => p.imageId).filter((i) => !photos.includes(i));
  });
  if (!removed) return failed("This dress was deleted already.");
  await dropUnusedPhotos(removed);
  revalidatePath("/", "layout");
  redirect("/admin/dresses");
}

export async function deleteProduct(form: FormData): Promise<void> {
  await requireAdmin();
  const productId = id.parse(form.get("id"));
  const db = await getDb();
  const photos = await db.select().from(productPhotos).where(eq(productPhotos.productId, productId));
  await db.delete(products).where(eq(products.id, productId));
  await dropUnusedPhotos(photos.map((p) => p.imageId));
  revalidatePath("/", "layout");
  redirect("/admin/dresses");
}

export async function toggleStock(form: FormData): Promise<void> {
  await requireAdmin();
  const input = z.object({ id, inStock: z.enum(["yes", "no"]) }).parse(Object.fromEntries(form));
  await (await getDb()).update(products).set({ inStock: input.inStock === "yes" }).where(eq(products.id, input.id));
  revalidatePath("/", "layout");
}

/* ---------- Collections ---------- */

export async function saveCollection(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const schema = z.object({ id: z.literal("").or(id), name: text(40).min(1, "Enter a name."), position: z.coerce.number().int().min(0).max(999) });
  const result = parse(schema, form);
  if ("error" in result) return failed(result.error);
  const photo = photoIds.safeParse(form.getAll("photos"));
  if (!photo.success) return failed("Pick the photo again.");

  const { id: collectionId, name, position } = result.data;
  const db = await getDb();
  const all = await db.select().from(collections);
  const old = all.find((c) => c.id === collectionId);
  const others = new Set(all.filter((c) => c.id !== collectionId).map((c) => c.slug));
  const base = slugify(name);
  let slug = base;
  for (let n = 2; others.has(slug); n++) slug = `${base}-${n}`;

  const values = { name, slug, position, imageId: photo.data[0] ?? null };
  if (collectionId) await db.update(collections).set(values).where(eq(collections.id, collectionId));
  else await db.insert(collections).values(values);
  if (old?.imageId && old.imageId !== values.imageId) await dropUnusedPhotos([old.imageId]);
  return saved(collectionId ? "Saved." : `${name} added.`);
}

export async function deleteCollection(form: FormData): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  const [old] = await db.delete(collections).where(eq(collections.id, id.parse(form.get("id")))).returning();
  if (old?.imageId) await dropUnusedPhotos([old.imageId]);
  revalidatePath("/", "layout");
}

/* ---------- Landing and Instagram photos ---------- */

export async function saveGallery(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const place = z.enum(["landing", "instagram"]).parse(form.get("place"));
  const photos = photoIds.safeParse(form.getAll("photos"));
  if (!photos.success) return failed("12 photos is the most.");
  if (place === "landing" && photos.data.length !== 5) return failed(`The landing needs exactly 5 photos. You have ${photos.data.length}.`);

  const db = await getDb();
  const old = await db.select().from(gallery).where(eq(gallery.place, place));
  await db.transaction(async (tx) => {
    await tx.delete(gallery).where(eq(gallery.place, place));
    if (photos.data.length) await tx.insert(gallery).values(photos.data.map((imageId, position) => ({ place, imageId, position })));
  });
  await dropUnusedPhotos(old.map((g) => g.imageId).filter((i) => !photos.data.includes(i)));
  return saved();
}

/* ---------- Reviews ---------- */

export async function addReview(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = parse(z.object({ text: text(500).min(1, "Enter the review."), name: text(60).min(1, "Enter the customer's name.") }), form);
  if ("error" in result) return failed(result.error);
  const db = await getDb();
  const [n] = await db.select({ n: count() }).from(reviews);
  if ((n?.n ?? 0) >= 50) return failed("50 reviews is the most. Delete an old one first.");
  await db.insert(reviews).values(result.data);
  return saved("Review added.");
}

export async function deleteReview(form: FormData): Promise<void> {
  await requireAdmin();
  await (await getDb()).delete(reviews).where(eq(reviews.id, id.parse(form.get("id"))));
  revalidatePath("/", "layout");
}

/* ---------- Shop details ---------- */

const settingsForm = z.object({
  whatsapp: z.string().trim().max(30).transform((v, ctx) => {
    if (v === "") return "";
    const phone = cleanPhone(v);
    if (!phone) ctx.addIssue({ code: "custom", message: "Enter a full WhatsApp number, like 98765 43210." });
    return phone ?? "";
  }),
  instagram: text(100).transform((v) => v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, "")),
  address: text(300),
  hours: text(100),
  headline: text(40).min(1, "Enter the headline."),
  tagline: text(80),
});

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = parse(settingsForm, form);
  if ("error" in result) return failed(result.error);
  await (await getDb()).update(settings).set(result.data).where(eq(settings.id, 1));
  return saved();
}
