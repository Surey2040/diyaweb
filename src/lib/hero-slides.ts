import type { HeroSlide } from "@/components/HeroSlider";

/**
 * Easy-to-edit Hero Slides (used by BOTH Mobile and Windows/Desktop hero banners).
 * To change a slide: edit text, link, or swap images inside `public/hero/`.
 */
export const HERO_SLIDES: HeroSlide[] = [
  {
    title: "Lilac",
    accent: "Grace",
    name: "Purple Woven Saree",
    line: "Handpicked lilac weave draped with a crisp ivory border.",
    model: "/hero/diya-purple-saree.webp?v=3",
    // Baked from `model` by `npm run hero:art`: run it again after changing the photo.
    lit: "/hero/diya-purple-saree-lit.webp",
    shadow: "/hero/diya-purple-saree-shadow.webp",
    fabric: "/hero/diya-purple-saree.webp?v=3",
    href: "/#arrivals",
    glow: "#c9a3d6",
    tone: "#362044",
    offsetX: 28,
  },
];
