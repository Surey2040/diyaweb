"use server";

import { asc, count, desc, eq, inArray, min, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { collections, gallery, images, orderStatus, productPhotos, products, reviews, settings, subcategories } from "@/db/schema";
import { cleanPhone, slugify } from "@/lib/format";
import { changeOrderStatus } from "@/lib/order-status";
import { cleanUpNowAndThen, NotAPhoto, oneAtATime, storePhoto, takeUploadSlot } from "@/lib/photos";
import { type SizeStock, stockState } from "@/lib/stock";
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

/** Form values for an action with no message to show (buttons): null when they are not right, and nothing happens. */
function input<T extends z.ZodType>(schema: T, form: FormData): z.output<T> | null {
  const result = schema.safeParse(Object.fromEntries(form));
  return result.success ? result.data : null;
}

/* What the owner reads when a form names something that is gone (deleted in another tab, or an old page). */
const PHOTO_GONE = "A photo you picked is no longer there. Pick it again and save.";
const COLLECTION_GONE = "This collection was deleted. Refresh the page and try again.";

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];
type Reader = Awaited<ReturnType<typeof getDb>> | Tx;

/** True when every photo id is a stored photo. */
async function photosExist(db: Reader, ids: (string | null | undefined)[]): Promise<boolean> {
  const wanted = [...new Set(ids.filter((i): i is string => !!i && z.uuid().safeParse(i).success))];
  if (!wanted.length) return true;
  const found = await db.select({ id: images.id }).from(images).where(inArray(images.id, wanted));
  return found.length === wanted.length;
}

/** True when the collection is there (no collection, null, is fine). */
async function collectionExists(db: Reader, collectionId: number | null | "") {
  if (!collectionId) return true;
  return (await db.select({ id: collections.id }).from(collections).where(eq(collections.id, collectionId))).length > 0;
}

/** PostgreSQL's "the thing this points at is not there" error (a photo or collection deleted at that very moment). */
function isMissingReference(e: unknown): boolean {
  for (let err = e as { code?: string; cause?: unknown } | undefined, depth = 0; err && depth < 4; err = err.cause as typeof err, depth++) {
    if (err.code === "23503") return true;
  }
  return false;
}

/* ---------- Login ---------- */

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const result = await tryLogin(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
  if (!result.ok) return failed(result.error ?? "Wrong username or password.");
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
  if (!takeUploadSlot()) return { error: "That is a lot of photos at once. Wait a few minutes and try again." };
  const db = await getDb();
  try {
    // One at a time: a big photo takes real work, and a burst of them must not slow the shop.
    const id = await oneAtATime(async () => storePhoto(db, new Uint8Array(await file.arrayBuffer())));
    // Now and then, photos uploaded on forms that were never saved are cleared away (after a day).
    void cleanUpNowAndThen(db);
    return { id };
  } catch (e) {
    return { error: e instanceof NotAPhoto ? e.message : "This file could not be read as a photo. Use JPG, PNG or WebP." };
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
      db.select({ id: subcategories.photo }).from(subcategories).where(inArray(subcategories.photo, ids)),
      db.select({ id: collections.banner }).from(collections).where(inArray(collections.banner, ids)),
      db.select({ id: subcategories.banner }).from(subcategories).where(inArray(subcategories.banner, ids)),
      db.select({ id: settings.heroBackground }).from(settings).where(inArray(settings.heroBackground, ids)),
      db.select({ id: settings.heroModel }).from(settings).where(inArray(settings.heroModel, ids)),
    ])).flat().map((r) => r.id),
  );
  const unused = ids.filter((i) => !used.has(i));
  if (unused.length) await db.delete(images).where(inArray(images.id, unused));
}

/* ---------- Orders ---------- */

/**
 * An order's pieces are out of the counted stock while it is new, confirmed, sent or done (placeOrder takes them
 * when the order is saved); cancelling puts them back. Each order is counted once either way (`stockTaken`).
 */
export async function setOrderStatus(form: FormData): Promise<{ error?: string }> {
  await requireAdmin();
  const asked = input(z.object({ id, status: z.enum(orderStatus.enumValues) }), form);
  if (!asked) return { error: "Refresh the page and try again." };
  const result = await changeOrderStatus(await getDb(), asked.id, asked.status);
  revalidatePath("/", "layout");
  return result.ok ? {} : { error: result.error };
}

/* ---------- Dresses ---------- */

/** Whole rupees. Empty means 0. */
const rupeeField = (what: string) => z.string().trim().default("").transform((v, ctx) => {
  const amount = v === "" ? 0 : Number(v.replace(/[₹,\s]/g, ""));
  if (!Number.isInteger(amount) || amount < 0 || amount > 10_000_000) ctx.addIssue({ code: "custom", message: `Enter the ${what} in whole rupees, like 1250.` });
  return amount;
});
/** A date from <input type="date">, or null when empty. */
const dayField = z.string().trim().default("").refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick the date again.").transform((v) => v || null);
const commaList = (max: number, each: number) => text(400).default("").transform((v) =>
  [...new Set(v.split(",").map((s) => s.trim().slice(0, each)).filter(Boolean))].slice(0, max));
const photoSlot = z.literal("").or(z.uuid()).default("");

const productForm = z.object({
  id: z.literal("").or(id),
  name: text(100).min(1, "Enter the dress name."),
  description: text(2000).default(""),
  fabric: text(80).default(""),
  care: text(600).default(""),
  price: rupeeField("price"),
  mrp: rupeeField("MRP"),
  offerPrice: rupeeField("offer price"),
  offerStarts: dayField,
  offerEnds: dayField,
  sizes: commaList(15, 20),
  tags: commaList(4, 24),
  collectionId: z.literal("").or(id),
  accent: z.string().trim().default("").refine((v) => v === "" || /^#[0-9a-f]{6}$/i.test(v), "Pick the colour again."),
  colourName: text(30).default(""),
  // One word per dress shape, matched without regard to case or spaces.
  colourGroup: text(40).default("").transform((v) => v.toLowerCase().replace(/\s+/g, "-")),
  photo_front: photoSlot,
  photo_back: photoSlot,
  photo_side: photoSlot,
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = parse(productForm, form);
  if ("error" in result) return failed(result.error);
  const { id: productId, collectionId, photo_front, photo_back, photo_side, ...rest } = result.data;

  // Slot positions: 0 front, 1 back, 2 side. An empty slot is skipped.
  const slots = [photo_front, photo_back, photo_side].map((imageId, position) => ({ imageId, position })).filter((s) => s.imageId);
  if (!slots.length) return failed("Add at least one photo: front, back or side.");
  if (new Set(slots.map((s) => s.imageId)).size !== slots.length) return failed("The same photo is in two places. Use a different photo for each.");

  if (rest.mrp > 0 && rest.price > 0 && rest.mrp <= rest.price) return failed("The MRP should be more than the price. Leave MRP empty if there is no crossed-out price.");
  if (rest.offerPrice > 0 && (rest.price === 0 || rest.offerPrice >= rest.price)) return failed("The offer price should be less than the price.");
  if (rest.offerStarts && rest.offerEnds && rest.offerEnds < rest.offerStarts) return failed("The offer's last day is before its first day.");

  const sizes = rest.sizes;
  const stock = readStock(form.get("stock"), sizes);
  if (stock === "bad") return failed("Enter the pieces left as whole numbers, like 3.");
  // Counted stock decides sold out by itself; otherwise the sizes tapped sold out and the tick do.
  const soldOutSizes = stock ? stockState(sizes, stock).soldOutSizes : [...new Set(form.getAll("soldOutSizes").map(String))].filter((s) => sizes.includes(s));
  if (!stock && sizes.length > 0 && soldOutSizes.length === sizes.length) return failed("Every size is marked sold out. Untick “In stock” instead, or keep one size open.");

  const db = await getDb();
  const known = new Set(collectionId
    ? (await db.select({ slug: subcategories.slug }).from(subcategories).where(eq(subcategories.collectionId, collectionId))).map((s) => s.slug)
    : []);
  const varieties = [...new Set(form.getAll("subcategories").map(String))].filter((s) => known.has(s));

  const isNew = form.has("isNew");
  const values = {
    ...rest,
    // No offer price means no offer dates either.
    ...(rest.offerPrice === 0 ? { offerStarts: null, offerEnds: null } : {}),
    soldOutSizes,
    subcategories: varieties,
    collectionId: collectionId || null,
    isNew,
    inCatalogue: form.has("inCatalogue"),
    inStock: stock ? stockState(sizes, stock).inStock : form.has("inStock"),
    stock,
    hidden: form.has("hidden"),
    fullPhotos: form.get("photoStyle") === "full",
  };

  let removed: string[] | "dress gone" | "collection gone" | "photo gone";
  try {
    removed = await db.transaction(async (tx) => {
      // The collection and photos picked may have been deleted since the form opened (another tab, an old page).
      if (!(await collectionExists(tx, collectionId))) return "collection gone" as const;
      if (!(await photosExist(tx, slots.map((s) => s.imageId)))) return "photo gone" as const;
      const [before] = productId ? await tx.select({ isNew: products.isNew }).from(products).where(eq(products.id, productId)) : [];
      if (productId && !before) return "dress gone" as const;
      // A dress that just became a new arrival goes to the front of the carousel.
      const front = isNew && !before?.isNew
        ? { newPosition: ((await tx.select({ n: min(products.newPosition) }).from(products).where(eq(products.isNew, true)))[0]?.n ?? 1) - 1 }
        : {};
      const old = productId ? await tx.select().from(productPhotos).where(eq(productPhotos.productId, productId)) : [];
      const [row] = productId
        ? await tx.update(products).set({ ...values, ...front }).where(eq(products.id, productId)).returning({ id: products.id })
        : await tx.insert(products).values({ ...values, ...front }).returning({ id: products.id });
      if (!row) return "dress gone" as const;
      await tx.delete(productPhotos).where(eq(productPhotos.productId, row.id));
      await tx.insert(productPhotos).values(slots.map((s) => ({ productId: row.id, imageId: s.imageId, position: s.position })));
      return old.map((p) => p.imageId).filter((i) => !slots.some((s) => s.imageId === i));
    });
  } catch (e) {
    // Deleted in the very moment between the check and the save.
    if (isMissingReference(e)) return failed("A collection or photo on this form was just deleted. Refresh the page and try again.");
    throw e;
  }
  if (removed === "dress gone") return failed("This dress was deleted already.");
  if (removed === "collection gone") return failed(COLLECTION_GONE);
  if (removed === "photo gone") return failed(PHOTO_GONE);
  await dropUnusedPhotos(removed);
  revalidatePath("/", "layout");
  redirect("/admin/dresses");
}
/** The stock editor sends {"S": 3, ...} as JSON, or nothing when the dress does not count stock. */
function readStock(raw: FormDataEntryValue | null, sizes: string[]): SizeStock | null | "bad" {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return "bad"; }
  const counts = z.record(z.string(), z.number().int().min(0).max(100_000)).safeParse(parsed);
  if (!counts.success) return "bad";
  const keys = sizes.length ? sizes : [""];
  return Object.fromEntries(keys.map((k) => [k, counts.data[k] ?? 0]));
}

export async function deleteProduct(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id }), form);
  if (!asked) return;
  const productId = asked.id;
  const db = await getDb();
  const photos = await db.select().from(productPhotos).where(eq(productPhotos.productId, productId));
  await db.delete(products).where(eq(products.id, productId));
  await dropUnusedPhotos(photos.map((p) => p.imageId));
  revalidatePath("/", "layout");
  redirect("/admin/dresses");
}

export async function toggleStock(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id, inStock: z.enum(["yes", "no"]) }), form);
  if (!asked) return;
  await (await getDb()).update(products).set({ inStock: asked.inStock === "yes" }).where(eq(products.id, asked.id));
  revalidatePath("/", "layout");
}

/* ---------- New arrivals ---------- */

/** Up or down one place in the carousel. Positions are rewritten as 0, 1, 2… each time. */
export async function moveArrival(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id, dir: z.enum(["up", "down"]) }), form);
  if (!asked) return;
  const db = await getDb();
  await db.transaction(async (tx) => {
    const list = await tx.select({ id: products.id }).from(products).where(eq(products.isNew, true))
      .orderBy(asc(products.newPosition), desc(products.createdAt), desc(products.id));
    const at = list.findIndex((p) => p.id === asked.id);
    const to = asked.dir === "up" ? at - 1 : at + 1;
    if (at < 0 || to < 0 || to >= list.length) return;
    [list[at], list[to]] = [list[to]!, list[at]!];
    for (const [position, p] of list.entries()) await tx.update(products).set({ newPosition: position }).where(eq(products.id, p.id));
  });
  revalidatePath("/", "layout");
}

/** Puts a dress into the carousel (at the front) or takes it out. */
export async function setArrival(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id, on: z.enum(["yes", "no"]) }), form);
  if (!asked) return;
  const db = await getDb();
  if (asked.on === "yes") {
    const [first] = await db.select({ n: min(products.newPosition) }).from(products).where(eq(products.isNew, true));
    await db.update(products).set({ isNew: true, newPosition: (first?.n ?? 1) - 1 }).where(eq(products.id, asked.id));
  } else {
    await db.update(products).set({ isNew: false }).where(eq(products.id, asked.id));
  }
  revalidatePath("/", "layout");
}

/* ---------- Collections ---------- */

export async function saveCollection(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const schema = z.object({
    id: z.literal("").or(id),
    name: text(40).min(1, "Enter a name."),
    position: z.coerce.number().int().min(0).max(999),
    discountPercent: z.string().trim().default("").transform((v, ctx) => {
      const pct = v === "" ? 0 : Number(v.replace(/%/g, ""));
      if (!Number.isInteger(pct) || pct < 0 || pct > 90) ctx.addIssue({ code: "custom", message: "Enter the offer as a whole number from 1 to 90, like 20. Leave it empty for no offer." });
      return pct;
    }),
    discountStarts: dayField,
    discountEnds: dayField,
    banner: photoChoice,
    bannerLine: text(90).default(""),
  });
  const result = parse(schema, form);
  if ("error" in result) return failed(result.error);
  if (result.data.discountStarts && result.data.discountEnds && result.data.discountEnds < result.data.discountStarts) return failed("The offer's last day is before its first day.");
  const photo = photoIds.safeParse(form.getAll("photos"));
  if (!photo.success) return failed("Pick the photo again.");

  const { id: collectionId, name, position, discountPercent, banner, bannerLine } = result.data;
  const offer = discountPercent > 0
    ? { discountPercent, discountStarts: result.data.discountStarts, discountEnds: result.data.discountEnds }
    : { discountPercent: 0, discountStarts: null, discountEnds: null };
  const db = await getDb();
  const all = await db.select().from(collections);
  const old = all.find((c) => c.id === collectionId);
  const others = new Set(all.filter((c) => c.id !== collectionId).map((c) => c.slug));
  const base = slugify(name);
  let slug = base;
  for (let n = 2; others.has(slug); n++) slug = `${base}-${n}`;

  if (collectionId && !old) return failed(COLLECTION_GONE);
  const values = { name, slug, position, imageId: photo.data[0] ?? null, banner, bannerLine, ...offer };
  if (!(await photosExist(db, [values.imageId, banner]))) return failed(PHOTO_GONE);
  try {
    if (collectionId) await db.update(collections).set(values).where(eq(collections.id, collectionId));
    else await db.insert(collections).values(values);
  } catch (e) {
    if (isMissingReference(e)) return failed(PHOTO_GONE);
    throw e;
  }
  await dropUnusedPhotos([old?.imageId, old?.banner].filter((p): p is string => !!p && p !== values.imageId && p !== banner));
  return saved(collectionId ? "Saved." : `${name} added.`);
}

export async function deleteCollection(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id }), form);
  if (!asked) return;
  const db = await getDb();
  const collectionId = asked.id;
  // Its varieties go with it, so their uploaded photos may be free to delete too.
  const varietyPhotos = (await db.select({ photo: subcategories.photo, banner: subcategories.banner }).from(subcategories).where(eq(subcategories.collectionId, collectionId)))
    .flatMap((v) => [v.photo, v.banner ?? ""]).filter(isPhotoId);
  const [old] = await db.delete(collections).where(eq(collections.id, collectionId)).returning();
  await dropUnusedPhotos([...[old?.imageId, old?.banner].filter((p): p is string => !!p), ...varietyPhotos]);
  revalidatePath("/", "layout");
}

/* ---------- Varieties inside a collection ---------- */

const isPhotoId = (v: string) => z.uuid().safeParse(v).success;

export async function saveVariety(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const schema = z.object({
    id: z.literal("").or(id),
    collectionId: id,
    name: text(40).min(1, "Enter the variety's name, like Short Kurthi."),
    position: z.coerce.number().int().min(0).max(999).default(0),
    banner: photoChoice,
    bannerLine: text(90).default(""),
  });
  const result = parse(schema, form);
  if ("error" in result) return failed(result.error);
  const { id: varietyId, collectionId, name, position, banner, bannerLine } = result.data;

  const db = await getDb();
  if (!(await collectionExists(db, collectionId))) return failed(COLLECTION_GONE);
  const siblings = await db.select().from(subcategories).where(eq(subcategories.collectionId, collectionId));
  const old = siblings.find((s) => s.id === varietyId);
  if (varietyId && !old) return failed("This variety was deleted already.");
  if (siblings.some((s) => s.id !== varietyId && s.name.toLowerCase() === name.toLowerCase())) return failed(`${name} is already in this collection.`);

  // One photo: a new upload, or the photo it already had (which may be a built-in file path).
  const [photo = ""] = form.getAll("photos").map(String);
  if (photo && !isPhotoId(photo) && photo !== old?.photo) return failed("Pick the photo again.");
  if (!(await photosExist(db, [photo, banner]))) return failed(PHOTO_GONE);

  try {
    if (old) {
      // The slug stays, so dresses keep this variety after a rename.
      await db.update(subcategories).set({ name, position, photo, banner, bannerLine }).where(eq(subcategories.id, old.id));
      await dropUnusedPhotos([old.photo, old.banner ?? ""].filter((p) => isPhotoId(p) && p !== photo && p !== banner));
    } else {
      if (siblings.length >= 20) return failed("20 varieties is the most for one collection.");
      const taken = new Set(siblings.map((s) => s.slug));
      const base = slugify(name);
      let slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
      await db.insert(subcategories).values({ collectionId, name, slug, photo, position, banner, bannerLine });
    }
  } catch (e) {
    // The collection was deleted in the very moment between the check and the save.
    if (isMissingReference(e)) return failed(COLLECTION_GONE);
    throw e;
  }
  return saved(old ? "Saved." : `${name} added.`);
}

export async function deleteVariety(form: FormData): Promise<void> {
  await requireAdmin();
  const asked = input(z.object({ id }), form);
  if (!asked) return;
  const db = await getDb();
  const [old] = await db.delete(subcategories).where(eq(subcategories.id, asked.id)).returning();
  if (!old) return;
  // Dresses in this collection forget the variety.
  await db.update(products).set({ subcategories: sql`array_remove(${products.subcategories}, ${old.slug})` })
    .where(eq(products.collectionId, old.collectionId));
  await dropUnusedPhotos([old.photo, old.banner ?? ""].filter(isPhotoId));
  revalidatePath("/", "layout");
}

/* ---------- Instagram photos ---------- */

export async function saveGallery(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const where = z.literal("instagram").safeParse(form.get("place"));
  if (!where.success) return failed("Refresh the page and try again.");
  const place = where.data;
  const photos = photoIds.safeParse(form.getAll("photos"));
  if (!photos.success) return failed("12 photos is the most.");

  const db = await getDb();
  const old = await db.select().from(gallery).where(eq(gallery.place, place));
  try {
    const ok = await db.transaction(async (tx) => {
      if (!(await photosExist(tx, photos.data))) return false;
      await tx.delete(gallery).where(eq(gallery.place, place));
      if (photos.data.length) await tx.insert(gallery).values(photos.data.map((imageId, position) => ({ place, imageId, position })));
      return true;
    });
    if (!ok) return failed(PHOTO_GONE);
  } catch (e) {
    if (isMissingReference(e)) return failed(PHOTO_GONE);
    throw e;
  }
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
  const asked = input(z.object({ id }), form);
  if (!asked) return;
  await (await getDb()).delete(reviews).where(eq(reviews.id, asked.id));
  revalidatePath("/", "layout");
}

/* ---------- Shop details ---------- */

/** One photo from a PhotoPicker: its id, or nothing (null) for the built-in one. */
const photoChoice = z.string().trim().optional().refine((v) => !v || z.uuid().safeParse(v).success, "Pick the photo again.").transform((v) => v || null);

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
  heroBackground: photoChoice,
  heroModel: photoChoice,
  deliveryFee: rupeeField("delivery charge"),
  freeDeliveryFrom: rupeeField("free delivery total"),
  paymentMethods: text(60),
  sizeSwap: text(60),
  dispatchTime: text(60),
  packingPhoto: text(60),
});

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const result = parse(settingsForm, form);
  if ("error" in result) return failed(result.error);
  const db = await getDb();
  const [old] = await db.select({ heroBackground: settings.heroBackground, heroModel: settings.heroModel }).from(settings);
  if (!old) return failed("The shop details are missing from the database. Run: npm run db:setup");
  if (!(await photosExist(db, [result.data.heroBackground, result.data.heroModel]))) return failed(PHOTO_GONE);
  await db.update(settings).set(result.data).where(eq(settings.id, 1));
  await dropUnusedPhotos([old?.heroBackground, old?.heroModel].filter((p): p is string => !!p && p !== result.data.heroBackground && p !== result.data.heroModel));
  return saved();
}
