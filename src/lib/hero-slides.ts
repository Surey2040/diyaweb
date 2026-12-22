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
    fabric: "/hero/diya-purple-saree.webp?v=3",
    href: "/#arrivals",
    glow: "#c9a3d6",
    tone: "#362044",
    offsetX: 28,
  },
];
