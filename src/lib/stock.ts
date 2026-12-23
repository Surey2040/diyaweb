/**
 * Piece counts per size. A dress without sizes (sarees, free size) keeps its count under "".
 * Null means the dress does not count stock: then "sold out" is set by hand, as before.
 */
export type SizeStock = Record<string, number>;

/** The key a size is counted under. */
export const stockKey = (sizes: string[], size: string) => (sizes.length === 0 ? "" : size);

/** What the shop shows for counted stock: sizes at 0 are sold out, and with none left the dress is sold out. */
export function stockState(sizes: string[], stock: SizeStock): { soldOutSizes: string[]; inStock: boolean } {
  if (sizes.length === 0) return { soldOutSizes: [], inStock: (stock[""] ?? 0) > 0 };
  const soldOutSizes = sizes.filter((s) => (stock[s] ?? 0) <= 0);
  return { soldOutSizes, inStock: soldOutSizes.length < sizes.length };
}

/**
 * Takes an order's pieces out of the count (`sign` -1) or puts them back (`sign` +1).
 * Counts may dip below 0 when more was confirmed than was left, so putting back stays exact.
 */
export function moveStock(stock: SizeStock, sizes: string[], items: { size: string; qty: number }[], sign: 1 | -1): SizeStock {
  const next = { ...stock };
  for (const item of items) {
    const key = stockKey(sizes, item.size);
    if (!(key in next)) continue;
    next[key] = (next[key] ?? 0) + sign * item.qty;
  }
  return next;
}

/**
 * Order statuses whose pieces are off the shelf. A new order keeps its pieces from the moment it is placed,
 * so two shoppers can never both be told they got the same piece; cancelling puts them back.
 */
export const TAKES_STOCK = new Set(["new", "confirmed", "sent", "done"]);

/**
 * At this many pieces or fewer, a size is not ordered through the bag: the shopper asks on WhatsApp,
 * so the shop decides who gets the last pieces. Above it, an order keeps its pieces at once.
 */
export const FEW_LEFT = 2;

/** Counted sizes with only 1 to FEW_LEFT pieces left, and how many. Keys as in `stockKey`. */
export function fewLeftOf(sizes: string[], stock: SizeStock | null): Record<string, number> | undefined {
  if (!stock) return undefined;
  const keys = sizes.length ? sizes : [""];
  const few = Object.fromEntries(keys.map((k) => [k, stock[k] ?? 0] as const).filter(([, n]) => n > 0 && n <= FEW_LEFT));
  return Object.keys(few).length ? few : undefined;
}
