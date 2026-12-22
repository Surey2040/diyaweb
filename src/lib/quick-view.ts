import type { ArrivalSlide } from "@/components/ArrivalsCarousel";
import { ALL_SHOWCASE_ITEMS, type CatalogItem } from "./collection-catalog";
import { photoUrl } from "./format";
import type { ProductCard } from "./queries";

const DEFAULT_SIZES = ["S", "M", "L", "XL"];

export const COLLECTION_LABELS: Record<string, string> = {
  kurtis: "Kurtis",
  "raw-silks": "Raw Silks",
  rayon: "Rayon",
  "co-ord-set": "Co-ord Sets",
  cotton: "Cotton",
};

export function availableSizesOf(sizes?: string[], soldOutSizes?: string[]): string[] {
  const soldOut = new Set(soldOutSizes ?? []);
  return (sizes?.length ? sizes : DEFAULT_SIZES).filter((sz) => !soldOut.has(sz));
}

export function cardFromSlide(slide: ArrivalSlide): ProductCard {
  const fallbackId = -(slide.key.split("").reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7) % 100000 + 100);
  const sizes = slide.sizes === undefined
    ? DEFAULT_SIZES.filter((sz) => !(slide.soldOutSizes ?? []).includes(sz))
    : slide.sizes.filter((sz) => !(slide.soldOutSizes ?? []).includes(sz));

  return {
    id: slide.productId ?? fallbackId,
    name: slide.title,
    price: slide.price ?? 0,
    sizes,
    inStock: true,
    photo: slide.views?.[0]?.src ?? slide.image ?? null,
  };
}

export function slideFromCard(card: ProductCard & { description?: string }): ArrivalSlide {
  if (card.id < 0) {
    const curated = ALL_SHOWCASE_ITEMS.find((item) => item.productId === card.id);
    if (curated) return curated;
  }
  const fullSrc = photoUrl(card.photo, "full");
  return {
    key: `db-${card.id}`,
    productId: card.id,
    href: card.id > 0 ? `/dress/${card.id}` : "/#catalogue",
    image: fullSrc,
    title: card.name,
    description: card.description ?? "",
    badge: "",
    fit: "cover",
    bg: "#ffffff",
    price: card.price,
    sizes: card.sizes,
    details: card.description || "Handpicked small-batch piece from Diya Closet.",
    views: fullSrc ? [{ label: "View", src: fullSrc, full: true }] : [],
  };
}

export function discountPercent(price?: number, mrp?: number): number {
  if (!price || !mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function preferredQuickSize(sizes: string[], soldOutSizes?: string[]): string {
  const avail = availableSizesOf(sizes, soldOutSizes);
  if (avail.includes("M")) return "M";
  return avail[0] ?? "";
}

export function relatedShowcaseItems(slide: ArrivalSlide, limit = 4): { heading: string; items: CatalogItem[] } {
  const col = (slide as Partial<CatalogItem>).collection;
  const heading = col && COLLECTION_LABELS[col] ? `More from ${COLLECTION_LABELS[col]}` : "You may also love";
  const others = ALL_SHOWCASE_ITEMS.filter((item) => item.key !== slide.key && item.productId !== slide.productId);
  const sameCol = col ? others.filter((item) => item.collection === col) : [];
  const rest = col ? others.filter((item) => item.collection !== col) : others;
  return { heading, items: [...sameCol, ...rest].slice(0, limit) };
}

export function fabricCareDetails(fabric = ""): {
  headline: string;
  fabricCopy: string;
  fabricMoods: { emoji: string; label: string }[];
  careItems: { emoji: string; label: string }[];
} {
  const f = fabric.toLowerCase();
  if (f.includes("silk") || f.includes("chanderi")) {
    return {
      headline: `${fabric} · Festive Drape`,
      fabricCopy: "Lustrous festive sheen with crisp tailoring that holds its silhouette comfortably all evening.",
      fabricMoods: [
        { emoji: "✨", label: "Rich sheen" },
        { emoji: "🪡", label: "Crisp drape" },
        { emoji: "🌿", label: "Skin gentle" },
      ],
      careItems: [
        { emoji: "🫧", label: "Dry clean or cold dip" },
        { emoji: "🌤️", label: "Dry in cool shade" },
        { emoji: "♨️", label: "Steam on reverse" },
        { emoji: "🤍", label: "Fold in cotton wrap" },
      ],
    };
  }
  if (f.includes("rayon")) {
    return {
      headline: `${fabric} · Fluid Motion`,
      fabricCopy: "Cool, breathable fluid weave crafted for effortless movement from morning errands to evening plans.",
      fabricMoods: [
        { emoji: "🍃", label: "Cool touch" },
        { emoji: "🕊️", label: "Airy fall" },
        { emoji: "✨", label: "Day-to-night" },
      ],
      careItems: [
        { emoji: "🧺", label: "Mild cold wash" },
        { emoji: "🌤️", label: "Line dry in shade" },
        { emoji: "🚫", label: "Avoid tight wring" },
        { emoji: "♨️", label: "Low steam press" },
      ],
    };
  }
  return {
    headline: `${fabric || "Pure Cotton"} · Breathable`,
    fabricCopy: "Woven from naturally airy fibres for featherlight softness, crisp detail, and sunny-day comfort.",
    fabricMoods: [
      { emoji: "🌿", label: "Breathable" },
      { emoji: "☁️", label: "Feather-soft" },
      { emoji: "✨", label: "All-day wear" },
    ],
    careItems: [
      { emoji: "🧺", label: "Gentle hand wash" },
      { emoji: "🌤️", label: "Shade dry only" },
      { emoji: "🚫", label: "No bleach / soak" },
      { emoji: "♨️", label: "Warm reverse press" },
    ],
  };
}
