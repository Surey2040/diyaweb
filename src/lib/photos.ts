import { sql } from "drizzle-orm";
import sharp from "sharp";
import { images } from "@/db/schema";
import type { Db } from "@/db/client";

/** The photo formats the shop takes. Anything else (GIF, TIFF, AVIF, SVG…) is refused, even when sharp could read it. */
const FORMATS = new Set(["jpeg", "png", "webp"]);

/** A file that is not a JPG, PNG or WebP photo; its message goes to the owner. */
export class NotAPhoto extends Error {}

/** Checks that the file is a real JPG, PNG or WebP photo, makes two web sizes and stores them. Returns the photo's id. */
export async function storePhoto(db: Pick<Db, "insert">, file: Uint8Array): Promise<string> {
  const base = sharp(file, { limitInputPixels: 60_000_000 });
  let format: string | undefined;
  try {
    format = (await base.metadata()).format;
  } catch {
    throw new NotAPhoto("This file could not be read as a photo. Use JPG, PNG or WebP.");
  }
  if (!format || !FORMATS.has(format)) throw new NotAPhoto("Use a JPG, PNG or WebP photo.");
  const turned = base.rotate();
  const size = (width: number, quality: number) =>
    turned.clone().resize({ width, height: width * 2, fit: "inside", withoutEnlargement: true }).webp({ quality }).toBuffer();
  const [full, thumb] = await Promise.all([size(1400, 80), size(600, 76)]);
  const [row] = await db.insert(images).values({ full, thumb }).returning({ id: images.id });
  return row!.id;
}

/** How long an uploaded photo may wait to be used (the owner may still be filling in the form). */
export const UNUSED_PHOTO_HOURS = 24;

/**
 * Deletes photos uploaded more than UNUSED_PHOTO_HOURS ago that nothing shows: a photo uploaded on a form that
 * was never saved, or one a dress no longer uses. Every place a photo can be used is checked (the same list as
 * dropUnusedPhotos in src/app/admin/actions.ts). Returns how many were deleted.
 */
export async function deleteUnusedPhotos(db: Db, hours = UNUSED_PHOTO_HOURS): Promise<number> {
  const gone = await db.execute(sql`
    DELETE FROM images i
    WHERE i.created_at < now() - make_interval(hours => ${hours})
      AND NOT EXISTS (SELECT 1 FROM product_photos p WHERE p.image_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM gallery g WHERE g.image_id = i.id)
      AND NOT EXISTS (SELECT 1 FROM collections c WHERE c.image_id = i.id OR c.banner = i.id::text)
      AND NOT EXISTS (SELECT 1 FROM subcategories s WHERE s.photo = i.id::text OR s.banner = i.id::text)
      AND NOT EXISTS (SELECT 1 FROM settings st WHERE st.hero_background = i.id::text OR st.hero_model = i.id::text)
    RETURNING i.id`);
  return (gone as unknown as { rows?: unknown[] }).rows?.length ?? (gone as unknown as unknown[]).length ?? 0;
}

/*
 * Upload limits. One admin, so they live in this server's memory: at most UPLOADS_PER_WINDOW photos per window,
 * and one photo processed at a time (a 60-megapixel photo takes real work), so a burst never slows the shop.
 */
export const UPLOADS_PER_WINDOW = 40;
const WINDOW_MS = 10 * 60 * 1000;
let recent: number[] = [];
let queue: Promise<unknown> = Promise.resolve();

/** True when another upload is allowed now (and counts it). */
export function takeUploadSlot(now = Date.now()): boolean {
  recent = recent.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= UPLOADS_PER_WINDOW) return false;
  recent.push(now);
  return true;
}

/** Runs uploads one after another. */
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => {});
  return run;
}

/** The cleanup runs after an upload, at most once an hour. */
let lastCleanup = 0;
export async function cleanUpNowAndThen(db: Db, now = Date.now()) {
  if (now - lastCleanup < 60 * 60 * 1000) return;
  lastCleanup = now;
  try {
    await deleteUnusedPhotos(db);
  } catch (e) {
    console.error("Unused photo cleanup failed", e);
  }
}
