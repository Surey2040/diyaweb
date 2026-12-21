import sharp from "sharp";
import { images } from "@/db/schema";
import type { Db } from "@/db/client";

/** Checks that the file is a real photo, makes two web sizes and stores them. Returns the photo's id. */
export async function storePhoto(db: Pick<Db, "insert">, file: Uint8Array): Promise<string> {
  const base = sharp(file, { limitInputPixels: 60_000_000 }).rotate();
  const size = (width: number, quality: number) =>
    base.clone().resize({ width, height: width * 2, fit: "inside", withoutEnlargement: true }).webp({ quality }).toBuffer();
  const [full, thumb] = await Promise.all([size(1400, 80), size(600, 76)]);
  const [row] = await db.insert(images).values({ full, thumb }).returning({ id: images.id });
  return row!.id;
}
