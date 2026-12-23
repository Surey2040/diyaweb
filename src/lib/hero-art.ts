import { eq } from "drizzle-orm";
import sharp from "sharp";
import type { Db } from "@/db/client";
import { images, settings } from "@/db/schema";
import { HERO_ART_PAD } from "./hero-art-pad";

/**
 * The landing model is drawn as two flat pictures instead of live SVG filters (which phones redraw slowly):
 * - `lit`: her cut-out in the wall's light (a touch less saturated, lilac in the shadows, a faint glow
 *   round her edges), fading out towards her feet;
 * - `shadow`: her soft shadow on the wall, thrown down-right like the flowers' shadows. Small, as it is a blur.
 *
 * Both have the same canvas: the photo with extra see-through room on every side (HERO_ART_PAD).
 */

/** The effects, as shares of the photo's height, so any size of photo gets the same look. */
const LOOK = {
  shadow: { dx: 0.036, dy: 0.017, blur: 0.013, opacity: 0.42, color: [0.24, 0.12, 0.32] as const },
  rim: { erode: 0.0035, blur: 0.0025, opacity: 0.55, color: [0xf3 / 255, 0xe8 / 255, 0xf7 / 255] as const },
  /** She fades out between these heights of the photo (0 = top, 1 = bottom). */
  fade: { from: 0.72, to: 0.96 },
  saturate: 0.9,
  /** Per channel: out = in * slope + intercept. */
  grade: { r: [0.9, 0.06], g: [0.88, 0.05], b: [0.88, 0.09] } as const,
  /** The shadow file is stored at this share of the canvas size; the browser scales it up. */
  shadowScale: 0.4,
};

/**
 * She is baked at most this many pixels wide. On screen she is ~280px wide on a phone and ~400-450px on a
 * laptop, so this is sharp on a 3x phone and a 2x laptop. One size for both on purpose: an SVG <image> has
 * no srcset, and the browser fetches the hidden stage's picture too, so a second size would mean two downloads.
 */
export const HERO_MODEL_WIDTH = 800;

export type HeroArt = { lit: Buffer; shadow: Buffer };

/** Blurs one channel (0-255) with sharp. */
async function blur(channel: Uint8Array, width: number, height: number, sigma: number): Promise<Uint8Array> {
  if (sigma < 0.3) return channel;
  // sharp hands back 3 channels for a 1-channel input unless asked for one.
  const out = await sharp(channel, { raw: { width, height, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
  if (out.length !== width * height) throw new Error("hero-art: blur returned the wrong size");
  return new Uint8Array(out.buffer, out.byteOffset, out.length);
}

/** The smallest value in a (2r+1) square round each pixel: shrinks a shape by r pixels. */
function erode(channel: Uint8Array, width: number, height: number, r: number): Uint8Array {
  if (r < 1) return channel;
  const pass = new Uint8Array(channel.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let m = 255;
      for (let k = Math.max(0, x - r); k <= Math.min(width - 1, x + r) && m > 0; k++) m = Math.min(m, channel[row + k]!);
      pass[row + x] = m;
    }
  }
  const out = new Uint8Array(channel.length);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      let m = 255;
      for (let k = Math.max(0, y - r); k <= Math.min(height - 1, y + r) && m > 0; k++) m = Math.min(m, pass[k * width + x]!);
      out[y * width + x] = m;
    }
  }
  return out;
}

/** How visible she is at row `row` of the canvas (the fade towards her feet). */
function fadeAt(row: number, padY: number, photoHeight: number): number {
  const t = (row - padY) / photoHeight;
  if (t < 0 || t > 1) return 0;
  if (t <= LOOK.fade.from) return 1;
  if (t >= LOOK.fade.to) return 0;
  return 1 - (t - LOOK.fade.from) / (LOOK.fade.to - LOOK.fade.from);
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** Makes the `lit` and `shadow` pictures from a cut-out photo (any format sharp reads, with a see-through background). */
export async function makeHeroArt(input: Uint8Array): Promise<HeroArt> {
  const { data: src, info } = await sharp(input, { limitInputPixels: 60_000_000 })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const padX = Math.round(w * HERO_ART_PAD.x);
  const padY = Math.round(h * HERO_ART_PAD.y);
  const W = w + 2 * padX;
  const H = h + 2 * padY;
  const n = W * H;

  // Her alpha on the padded canvas.
  const alpha = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) alpha[(y + padY) * W + x + padX] = src[(y * w + x) * 4 + 3]!;
  }

  // The faint glow round her edges: her outline (alpha minus a slightly shrunk alpha), softened.
  const inner = erode(alpha, W, H, Math.round(h * LOOK.rim.erode));
  const rim = new Uint8Array(n);
  for (let i = 0; i < n; i++) rim[i] = Math.round((alpha[i]! * (255 - inner[i]!)) / 255);
  const rimSoft = await blur(rim, W, H, h * LOOK.rim.blur);

  // lit: saturation, grade, then the glow laid over her, then the fade.
  const s = LOOK.saturate;
  const [gr, gg, gb] = [LOOK.grade.r, LOOK.grade.g, LOOK.grade.b];
  const [rr, rg, rb] = LOOK.rim.color;
  const lit = Buffer.alloc(n * 4);
  for (let y = 0; y < H; y++) {
    const fade = fadeAt(y, padY, h);
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const a = alpha[i]! / 255;
      if (a === 0) continue;
      const sx = x - padX;
      const sy = y - padY;
      const o = (sy * w + sx) * 4;
      const r0 = src[o]! / 255;
      const g0 = src[o + 1]! / 255;
      const b0 = src[o + 2]! / 255;
      // The SVG "saturate" matrix.
      const r1 = (0.213 + 0.787 * s) * r0 + (0.715 - 0.715 * s) * g0 + (0.072 - 0.072 * s) * b0;
      const g1 = (0.213 - 0.213 * s) * r0 + (0.715 + 0.285 * s) * g0 + (0.072 - 0.072 * s) * b0;
      const b1 = (0.213 - 0.213 * s) * r0 + (0.715 - 0.715 * s) * g0 + (0.072 + 0.928 * s) * b0;
      const r2 = clamp01(r1 * gr[0] + gr[1]);
      const g2 = clamp01(g1 * gg[0] + gg[1]);
      const b2 = clamp01(b1 * gb[0] + gb[1]);
      // Glow over her, kept inside her shape.
      const wa = LOOK.rim.opacity * (rimSoft[i]! / 255) * a;
      const outA = wa + a * (1 - wa);
      const mix = (glow: number, base: number) => (glow * wa + base * a * (1 - wa)) / outA;
      const p = i * 4;
      lit[p] = Math.round(mix(rr, r2) * 255);
      lit[p + 1] = Math.round(mix(rg, g2) * 255);
      lit[p + 2] = Math.round(mix(rb, b2) * 255);
      lit[p + 3] = Math.round(outA * fade * 255);
    }
  }

  // shadow: her shape, softened and moved down-right, then the same fade (measured where it lands).
  const soft = await blur(alpha, W, H, h * LOOK.shadow.blur);
  const dx = Math.round(h * LOOK.shadow.dx);
  const dy = Math.round(h * LOOK.shadow.dy);
  const [sr, sg, sb] = LOOK.shadow.color.map((c) => Math.round(c * 255)) as [number, number, number];
  const shadow = Buffer.alloc(n * 4);
  for (let y = 0; y < H; y++) {
    const fade = fadeAt(y, padY, h);
    const from = y - dy;
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      shadow[p] = sr;
      shadow[p + 1] = sg;
      shadow[p + 2] = sb;
      const fx = x - dx;
      if (from < 0 || fx < 0 || fade === 0) continue;
      shadow[p + 3] = Math.round(soft[from * W + fx]! * LOOK.shadow.opacity * fade);
    }
  }

  const raw = { width: W, height: H, channels: 4 as const };
  const k = Math.min(1, HERO_MODEL_WIDTH / w);
  const [litOut, shadowOut] = await Promise.all([
    sharp(lit, { raw })
      .resize({ width: Math.round(W * k), height: Math.round(H * k), fit: "fill" })
      .webp({ quality: 82, alphaQuality: 90 })
      .toBuffer(),
    sharp(shadow, { raw })
      .resize({ width: Math.max(1, Math.round(W * LOOK.shadowScale)), height: Math.max(1, Math.round(H * LOOK.shadowScale)), fit: "fill" })
      .webp({ quality: 70, alphaQuality: 80 })
      .toBuffer(),
  ]);
  return { lit: litOut, shadow: shadowOut };
}

/**
 * Baking takes about a second, so the landing photo the owner chose in admin is baked once and kept in
 * memory. Only that one photo is baked: any other id gets null, so nobody can keep the server busy by
 * asking for pictures of every photo.
 */
let baked: { id: string; art: Promise<HeroArt | null> } | null = null;

export async function heroArtFor(db: Db, id: string): Promise<HeroArt | null> {
  const [shop] = await db.select({ heroModel: settings.heroModel }).from(settings);
  if (!shop?.heroModel || shop.heroModel !== id) return null;
  if (baked?.id !== id) {
    const art = (async () => {
      const [row] = await db.select({ full: images.full }).from(images).where(eq(images.id, id));
      return row ? makeHeroArt(new Uint8Array(row.full)) : null;
    })();
    baked = { id, art };
    // A failed bake is tried again on the next visit.
    art.then((a) => { if (!a && baked?.art === art) baked = null; }, () => { if (baked?.art === art) baked = null; });
  }
  return baked.art;
}
