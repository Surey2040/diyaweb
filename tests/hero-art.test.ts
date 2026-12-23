import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { openLocal } from "@/db/client";
import { settings } from "@/db/schema";
import { HERO_MODEL_WIDTH, heroArtFor, makeHeroArt } from "@/lib/hero-art";
import { HERO_ART_PAD } from "@/lib/hero-art-pad";
import { storePhoto } from "@/lib/photos";

/** A see-through 100x200 picture with an opaque pink block in the middle (x 30-69, y 20-179). */
async function cutout(): Promise<Buffer> {
  const w = 100, h = 200;
  const px = Buffer.alloc(w * h * 4);
  for (let y = 20; y < 180; y++) {
    for (let x = 30; x < 70; x++) px.set([220, 120, 200, 255], (y * w + x) * 4);
  }
  return sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

const decode = async (file: Buffer) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, alpha: (x: number, y: number) => data[(y * info.width + x) * 4 + 3]! };
};

describe("baked landing model", () => {
  it("bakes a big photo down to her 800px wide, keeping its shape and padding", async () => {
    const big = await sharp({ create: { width: 1400, height: 2000, channels: 4, background: { r: 200, g: 100, b: 180, alpha: 1 } } }).png().toBuffer();
    const lit = await decode((await makeHeroArt(big)).lit);
    const k = HERO_MODEL_WIDTH / 1400;
    expect(Math.abs(lit.w - Math.round((1400 + 2 * Math.round(1400 * HERO_ART_PAD.x)) * k))).toBeLessThanOrEqual(1);
    expect(Math.abs(lit.h - Math.round((2000 + 2 * Math.round(2000 * HERO_ART_PAD.y)) * k))).toBeLessThanOrEqual(1);
  });

  it("pads the canvas, keeps her where she was, fades her feet and throws the shadow down-right", async () => {
    const art = await makeHeroArt(await cutout());
    const lit = await decode(art.lit);
    const padX = Math.round(100 * HERO_ART_PAD.x);
    const padY = Math.round(200 * HERO_ART_PAD.y);
    expect([lit.w, lit.h]).toEqual([100 + 2 * padX, 200 + 2 * padY]);

    // Solid in the middle of the block, nothing outside it, and faded out near the bottom of the photo.
    expect(lit.alpha(padX + 50, padY + 60)).toBeGreaterThan(240);
    expect(lit.alpha(padX + 10, padY + 60)).toBe(0);
    // Fade runs from 72% to 96% of her height: at 87.5% about a third of her is left.
    expect(lit.alpha(padX + 50, padY + 140)).toBeGreaterThan(240);
    expect(Math.abs(lit.alpha(padX + 50, padY + 175) - 255 * (1 - (0.875 - 0.72) / 0.24))).toBeLessThan(12);

    // The shadow (stored smaller) falls to the right of her block, not to the left.
    const shadow = await decode(art.shadow);
    const k = shadow.w / lit.w;
    const at = (x: number, y: number) => shadow.alpha(Math.round(x * k), Math.round(y * k));
    expect(at(padX + 74, padY + 80)).toBeGreaterThan(20);
    expect(at(padX + 22, padY + 80)).toBeLessThan(at(padX + 74, padY + 80) / 3);
  });

  it("bakes only the photo chosen as the landing model, and only once", async () => {
    const db = await openLocal();
    await db.insert(settings).values({ id: 1 });
    const hero = await storePhoto(db, await cutout());
    const other = await storePhoto(db, await cutout());

    expect(await heroArtFor(db, hero)).toBeNull();
    await db.update(settings).set({ heroModel: hero });
    const first = await heroArtFor(db, hero);
    expect(first?.lit.length).toBeGreaterThan(0);
    expect(first?.shadow.length).toBeGreaterThan(0);
    expect(await heroArtFor(db, hero)).toBe(first);
    expect(await heroArtFor(db, other)).toBeNull();
  });
});
