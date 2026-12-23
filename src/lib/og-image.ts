import "server-only";
import sharp from "sharp";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/**
 * A link-preview picture (WhatsApp, Facebook, X) from a dress photo: 1200x630 JPEG, the size and format
 * every app shows. Dress photos are tall, so the whole photo sits in the middle over a soft, blurred,
 * stretched copy of itself instead of being cropped to a strip.
 */
export async function makeOgImage(photo: Buffer | Uint8Array): Promise<Buffer> {
  const input = Buffer.from(photo);
  const [backdrop, front] = await Promise.all([
    sharp(input).resize(OG_WIDTH, OG_HEIGHT, { fit: "cover" }).blur(28).modulate({ brightness: 0.92 }).toBuffer(),
    sharp(input).resize(OG_WIDTH, OG_HEIGHT, { fit: "inside", withoutEnlargement: false }).toBuffer({ resolveWithObject: true }),
  ]);
  const { width, height } = front.info;
  return sharp(backdrop)
    .composite([{ input: front.data, left: Math.round((OG_WIDTH - width) / 2), top: Math.round((OG_HEIGHT - height) / 2) }])
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}
