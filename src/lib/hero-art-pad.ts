/**
 * The baked landing pictures (src/lib/hero-art.ts) are the photo plus see-through room on every side,
 * as a share of the photo's width (x) and height (y), so her shadow is never cut off. The hero widens
 * the photo's box by the same share, so she stays exactly where the plain photo was.
 * Kept apart from hero-art.ts so the hero's browser code does not pull in sharp.
 */
export const HERO_ART_PAD = { x: 0.12, y: 0.06 };
