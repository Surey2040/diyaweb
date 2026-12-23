import { sql } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { collections, gallery, images, productPhotos, products, settings, subcategories } from "@/db/schema";
import { deleteUnusedPhotos, NotAPhoto, oneAtATime, storePhoto, takeUploadSlot, UPLOADS_PER_WINDOW } from "@/lib/photos";

let db: Db;
beforeAll(async () => {
  db = await openLocal();
  await db.insert(settings).values({});
});

const picture = (format: "jpeg" | "png" | "webp" | "gif" | "tiff") =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: "#4b315c" } }).toFormat(format).toBuffer();

describe("uploads", () => {
  it("take JPG, PNG and WebP, and refuse other formats and files that are not photos", async () => {
    for (const f of ["jpeg", "png", "webp"] as const) expect(await storePhoto(db, await picture(f))).toMatch(/-/);
    for (const f of ["gif", "tiff"] as const) await expect(storePhoto(db, await picture(f))).rejects.toThrow(NotAPhoto);
    await expect(storePhoto(db, new TextEncoder().encode("not a photo"))).rejects.toThrow(NotAPhoto);
  });

  it("allow only so many uploads in a while", () => {
    const start = 1_000_000_000_000;
    let allowed = 0;
    for (let i = 0; i < UPLOADS_PER_WINDOW + 5; i++) if (takeUploadSlot(start + i)) allowed++;
    expect(allowed).toBe(UPLOADS_PER_WINDOW);
    // Ten minutes later there is room again.
    expect(takeUploadSlot(start + 11 * 60 * 1000)).toBe(true);
  });

  it("process one upload at a time", async () => {
    let running = 0, most = 0;
    const work = () => oneAtATime(async () => { running++; most = Math.max(most, running); await new Promise((r) => setTimeout(r, 10)); running--; });
    await Promise.all([work(), work(), work()]);
    expect(most).toBe(1);
  });
});

describe("unused photo cleanup", () => {
  it("deletes a day-old photo nothing uses, and keeps every photo in use and every fresh upload", async () => {
    await db.delete(images);
    const one = async () => storePhoto(db, await picture("webp"));
    const [unused, fresh, onDress, inGallery, onCollection, asBanner, onVariety, asHero] = await Promise.all(Array.from({ length: 8 }, one));
    const [dress] = await db.insert(products).values({ name: "D" }).returning({ id: products.id });
    await db.insert(productPhotos).values({ productId: dress!.id, imageId: onDress!, position: 0 });
    await db.insert(gallery).values({ place: "instagram", imageId: inGallery!, position: 0 });
    const [c] = await db.insert(collections).values({ slug: "c", name: "C", imageId: onCollection!, banner: asBanner! }).returning({ id: collections.id });
    await db.insert(subcategories).values({ collectionId: c!.id, slug: "v", name: "V", photo: onVariety! });
    await db.update(settings).set({ heroModel: asHero! });
    // Everything but the fresh upload was uploaded two days ago.
    await db.execute(sql`update images set created_at = now() - interval '2 days' where id <> ${fresh}`);

    expect(await deleteUnusedPhotos(db)).toBe(1);
    const left = (await db.select({ id: images.id }).from(images)).map((r) => r.id).sort();
    expect(left).toEqual([fresh, onDress, inGallery, onCollection, asBanner, onVariety, asHero].sort());
    expect(left).not.toContain(unused);
  });
});
