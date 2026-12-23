import type { HeroSlide } from "@/components/HeroSlider";

/**
 * The built-in hero picture (used by both the phone and the laptop hero), until a model photo is chosen in admin.
 * To change it: swap the images inside `public/hero/`.
 */
export const HERO_SLIDES: HeroSlide[] = [
  {
    name: "Purple Woven Saree",
    model: "/hero/diya-purple-saree.webp?v=3",
    // Baked from `model` by `npm run hero:art`: run it again after changing the photo.
    lit: "/hero/diya-purple-saree-lit.webp",
    shadow: "/hero/diya-purple-saree-shadow.webp",
    offsetX: 28,
  },
];
