/**
 * Bakes the built-in landing model's light and shadow into two pictures (see src/lib/hero-art.ts).
 * Run after changing a model photo in public/hero/:  npm run hero:art
 * A photo the owner uploads in admin is baked by the server instead, the first time it is shown.
 */
import { readFile, writeFile } from "node:fs/promises";
import { makeHeroArt } from "../src/lib/hero-art";
import { HERO_SLIDES } from "../src/lib/hero-slides";

for (const slide of HERO_SLIDES) {
  const file = `public${slide.model.split("?")[0]}`;
  const art = await makeHeroArt(await readFile(file));
  const base = file.replace(/\.[a-z]+$/i, "");
  await writeFile(`${base}-lit.webp`, art.lit);
  await writeFile(`${base}-shadow.webp`, art.shadow);
  const kb = (b: Buffer) => `${Math.round(b.length / 1024)} KB`;
  console.log(`${file}: lit ${kb(art.lit)}, shadow ${kb(art.shadow)}`);
}
