import { matchesSearch, type Searchable } from "./search";

/** What the /shop page filters and sorts on: the short catalog slide carries all of it. */
export type ShopItem = Searchable & {
  productId?: number;
  price?: number;
  sizes?: string[];
  soldOutSizes?: string[];
  soldOut?: boolean;
  collection?: string;
};

export const SORTS = {
  recommended: "Recommended",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  newest: "Newest",
} as const;
export type ShopSort = keyof typeof SORTS;

export type ShopQuery = {
  /** A collection slug, or "" for all. */
  collection: string;
  /** A size, or "" for any. */
  size: string;
  /** Highest price in rupees, or 0 for any. */
  max: number;
  sort: ShopSort;
  /** Typed search words (see src/lib/search.ts), or "" for none. */
  q: string;
};

export const NO_FILTER: ShopQuery = { collection: "", size: "", max: 0, sort: "recommended", q: "" };

/** Sizes still on sale (not sold out). */
export const sizesLeft = (i: ShopItem) => (i.soldOut ? [] : (i.sizes ?? []).filter((s) => !i.soldOutSizes?.includes(s)));

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "XXXL", "4XL", "5XL"];
/** Every size some dress still has, smallest first (sizes with no known place keep their order, after). */
export function sizeOptions(items: ShopItem[]): string[] {
  const all = [...new Set(items.flatMap(sizesLeft))];
  const at = (s: string) => { const i = SIZE_ORDER.indexOf(s.toUpperCase()); return i < 0 ? SIZE_ORDER.length : i; };
  return all.sort((a, b) => at(a) - at(b));
}

/** "Up to ₹…" steps that split the priced dresses: ₹250 apart (₹500 when the range is wide), the top one left out (it is "any"). */
export function priceSteps(items: ShopItem[]): number[] {
  const prices = items.map((i) => i.price ?? 0).filter((p) => p > 0);
  if (prices.length < 2) return [];
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const step = hi - lo > 1500 ? 500 : 250;
  const steps: number[] = [];
  for (let s = Math.ceil(lo / step) * step; s < hi; s += step) steps.push(s);
  return steps;
}

/** The /shop query from the address bar; anything unknown falls back to no filter. */
export function parseShopQuery(params: Record<string, string | string[] | undefined>): ShopQuery {
  const one = (k: string) => { const v = params[k]; return typeof v === "string" ? v.slice(0, 60) : ""; };
  const max = Number(one("max"));
  const sort = one("sort");
  return {
    collection: one("collection"),
    size: one("size"),
    max: Number.isInteger(max) && max > 0 && max < 1_000_000 ? max : 0,
    // Object.hasOwn, not `in`: `in` also says yes to "__proto__" and "toString", which every object has.
    sort: Object.hasOwn(SORTS, sort) ? (sort as ShopSort) : "recommended",
    q: one("q").replace(/\s+/g, " ").trim(),
  };
}

/** The address bar's query for `q` ("" when nothing is picked), so a filtered list can be shared. */
export function shopQueryString(q: ShopQuery): string {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.collection) p.set("collection", q.collection);
  if (q.size) p.set("size", q.size);
  if (q.max) p.set("max", String(q.max));
  if (q.sort !== "recommended") p.set("sort", q.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * The dresses `q` asks for. `items` come newest first (the catalog's order); `ranked` is the shop's
 * recommended order of ids (src/lib/ranking.ts). Sold out stays last in every sort, Ask price last among the rest
 * when sorting by price.
 */
export function filterShop<T extends ShopItem>(items: T[], ranked: number[], q: ShopQuery): T[] {
  const rank = new Map(ranked.map((id, i) => [id, i]));
  const age = new Map(items.map((item, i) => [item, i]));
  const rankOf = (i: T) => rank.get(i.productId ?? -1) ?? ranked.length + (age.get(i) ?? 0);
  const shown = items.filter((i) =>
    (!q.collection || i.collection === q.collection)
    && (!q.size || sizesLeft(i).includes(q.size))
    && (!q.max || ((i.price ?? 0) > 0 && i.price! <= q.max))
    && matchesSearch(i, q.q));
  const priced = (i: T) => (i.price ?? 0) > 0;
  const by: Record<ShopSort, (a: T, b: T) => number> = {
    recommended: (a, b) => rankOf(a) - rankOf(b),
    newest: (a, b) => age.get(a)! - age.get(b)!,
    "price-asc": (a, b) => Number(priced(b)) - Number(priced(a)) || (a.price ?? 0) - (b.price ?? 0) || rankOf(a) - rankOf(b),
    "price-desc": (a, b) => Number(priced(b)) - Number(priced(a)) || (b.price ?? 0) - (a.price ?? 0) || rankOf(a) - rankOf(b),
  };
  return shown.sort((a, b) => Number(!!a.soldOut) - Number(!!b.soldOut) || by[q.sort](a, b));
}
