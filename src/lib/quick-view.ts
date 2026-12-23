import type { ArrivalSlide } from "@/components/ArrivalsCarousel";
import { dressPath } from "./dress-url";
import { photoUrl } from "./format";
import type { ProductCard } from "./queries";

/**
 * The sizes a dress offers when nobody said (no `sizes` at all), everywhere: the quick view's buttons and the
 * card that goes in the bag must match, or a picked size can never be added. Every shop dress gives its sizes.
 */
export const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"];

/**
 * Sizes still on sale. Undefined sizes (not given) fall back to DEFAULT_SIZES; an empty list is a free-size
 * dress (a saree), which has no sizes to pick.
 */
export function availableSizesOf(sizes?: string[], soldOutSizes?: string[]): string[] {
  const soldOut = new Set(soldOutSizes ?? []);
  return (sizes ?? DEFAULT_SIZES).filter((sz) => !soldOut.has(sz));
}

/** True for a dress sold in one size for everybody (saree, dupatta): no size picker, labelled "Free size". */
export const isFreeSize = (sizes?: string[]) => sizes !== undefined && sizes.length === 0;

export type SizeChartRow = [size: string, bust: string, length: string];

/** The kurti size chart (bust and length, in inches). Only for kurtis: see sizeChartFor. */
export const KURTI_CHART: SizeChartRow[] = [
  ["S", '36"', '29"'],
  ["M", '38"', '29.5"'],
  ["L", '40"', '30"'],
  ["XL", '42"', '30.5"'],
  ["XXL", '44"', '31"'],
];

const KURTI_WORDS = /\b(kurti|kurtis|kurthi|kurthis|kurta|kurtas|tunic|tunics|tops?)\b/i;

/**
 * The size chart for a dress, or null when there is none to show. The kurti chart shows only for a kurti (the
 * word kurti, kurthi, kurta, tunic or top in its name, collection or variety) sized in its letters; a saree,
 * a gown or kids' wear gets no chart at all, since a wrong chart is worse than none (they ask on WhatsApp).
 */
export function sizeChartFor(slide: Pick<ArrivalSlide, "title" | "collection" | "collectionName" | "subcategories" | "sizes">): SizeChartRow[] | null {
  const sizes = slide.sizes ?? DEFAULT_SIZES;
  if (!sizes.length) return null;
  const words = [slide.title, slide.collection, slide.collectionName, ...(slide.subcategories ?? [])]
    .filter(Boolean)
    .join(" ")
    .replace(/[-_]/g, " ");
  if (!KURTI_WORDS.test(words)) return null;
  const known = new Set(KURTI_CHART.map(([s]) => s));
  return sizes.every((s) => known.has(s)) ? KURTI_CHART : null;
}

export function cardFromSlide(slide: ArrivalSlide): ProductCard {
  const fallbackId = -(slide.key.split("").reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7) % 100000 + 100);
  const sizes = availableSizesOf(slide.sizes, slide.soldOutSizes);

  return {
    id: slide.productId ?? fallbackId,
    name: slide.title,
    price: slide.price ?? 0,
    sizes,
    inStock: !slide.soldOut,
    // The bag and likes show this small: the small photo, not the 1400px one.
    photo: coverOf(slide),
    ...(slide.fewLeft ? { fewLeft: slide.fewLeft } : {}),
  };
}

/** Pieces left of the picked size when it is one of the last few (asked for on WhatsApp), else 0. */
export function fewLeftFor(card: Pick<ProductCard, "sizes" | "fewLeft">, size: string): number {
  return card.fewLeft?.[card.sizes.length ? size : ""] ?? 0;
}

/**
 * Dress cards are real links to the dress page (/dress/name-12), so Google finds every dress and a shopper can long-press,
 * share or open one in a new tab. Only a plain left click (or tap) is taken over to open the quick view;
 * ctrl/cmd/shift/alt-click, middle-click and right-click stay normal link clicks.
 */
export function isPlainClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * Whether a slide has everything the quick view shows. Shop lists, the bag and likes carry short slides
 * (no `care`); the quick view fetches the full one for a shop dress when it opens it.
 */
export function hasFullDetails(slide: ArrivalSlide): boolean {
  return Array.isArray(slide.care) || !slide.productId || slide.productId <= 0;
}

/** A plain slide from a bag or likes card. The quick view fetches the full one when it opens it. */
export function slideFromCard(card: ProductCard & { description?: string }): ArrivalSlide {
  const fullSrc = photoUrl(card.photo, "full");
  const thumb = photoUrl(card.photo, "thumb");
  return {
    key: `db-${card.id}`,
    productId: card.id,
    href: card.id > 0 ? dressPath(card.id, card.name) : "/collections",
    image: fullSrc,
    thumb,
    title: card.name,
    description: card.description ?? "",
    badge: "",
    fit: "cover",
    bg: "#ffffff",
    price: card.price,
    sizes: card.sizes,
    soldOut: !card.inStock,
    ...(card.fewLeft ? { fewLeft: card.fewLeft } : {}),
    // Only the dress's own words: no claim made up for a dress without a description.
    ...(card.description ? { details: card.description } : {}),
    views: fullSrc ? [{ label: "View", src: fullSrc, ...(thumb ? { thumb } : {}), full: true }] : [],
  };
}

/** The small cover photo of a dress, for cards, search and lists (never the 1400px one when a small one exists). */
export function coverOf(slide: ArrivalSlide): string | null {
  return slide.views?.[0]?.thumb ?? slide.thumb ?? slide.views?.[0]?.src ?? slide.image ?? null;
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

/** Other dresses for the quick view: same collection first. */
export function relatedItems(slide: ArrivalSlide, catalog: ArrivalSlide[], limit = 4): { heading: string; items: ArrivalSlide[] } {
  const col = slide.collection;
  const heading = slide.collectionName ? `More from ${slide.collectionName}` : "You may also love";
  const others = catalog.filter((item) => item.key !== slide.key && item.productId !== slide.productId && !item.soldOut);
  const sameCol = col ? others.filter((item) => item.collection === col) : [];
  const rest = col ? others.filter((item) => item.collection !== col) : others;
  return { heading, items: [...sameCol, ...rest].slice(0, limit) };
}

/** Care lines typed in admin, each with a fitting picture. */
export function careTiles(lines: string[]): { emoji: string; label: string }[] {
  const pick = (line: string) => {
    const l = line.toLowerCase();
    if (l.includes("dry clean")) return "🫧";
    if (/bleach|soak|wring|tumble|avoid|don't|do not|no /.test(l)) return "🚫";
    if (/iron|press|steam/.test(l)) return "♨️";
    if (/dry|shade|sun/.test(l)) return "🌤️";
    if (/wash|rinse|clean/.test(l)) return "🧺";
    if (/fold|store|keep|wrap/.test(l)) return "🤍";
    return "✨";
  };
  return lines.map((label) => ({ emoji: pick(label), label }));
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
