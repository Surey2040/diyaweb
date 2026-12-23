/** What the shop's dress order looks at. */
export type RankFacts = {
  id: number;
  /** A place the owner set by hand (smaller first). Null or missing: no pin. */
  pin?: number | null;
  /** Some size can still be bought. */
  inStock: boolean;
  /** Ticked as a new arrival in admin. */
  isNew: boolean;
  /** Pieces sold lately (see SALES_DAYS). */
  sold: number;
  /** Today's price; 0 is "Ask price". */
  price: number;
  createdAt: Date;
};

/** How far back "selling well" looks: what sells now, not what sold once. */
export const SALES_DAYS = 90;

/**
 * The shop's dress order, each rule settling only ties left by the one before:
 * 1. pinned by the owner, in their order;  2. can be bought, before sold out (so sold out is always last);
 * 3. new arrivals;  4. sold more lately;  5. has a price, before "Ask price";  6. added more recently.
 */
export function compareDresses(a: RankFacts, b: RankFacts): number {
  const pinA = a.pin ?? Infinity, pinB = b.pin ?? Infinity;
  return (pinA === pinB ? 0 : pinA < pinB ? -1 : 1)
    || Number(b.inStock) - Number(a.inStock)
    || Number(b.isNew) - Number(a.isNew)
    || b.sold - a.sold
    || Number(b.price > 0) - Number(a.price > 0)
    || b.createdAt.getTime() - a.createdAt.getTime()
    || b.id - a.id;
}

/** `items` in the shop's order (a new array). */
export function rankDresses<T>(items: T[], facts: (item: T) => RankFacts): T[] {
  return items
    .map((item) => ({ item, f: facts(item) }))
    .sort((x, y) => compareDresses(x.f, y.f))
    .map(({ item }) => item);
}
