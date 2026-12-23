import { MAX_PIECES } from "./order-rules";
import type { ProductCard } from "./queries";

/*
 * The bag and likes as kept in the browser (localStorage). What comes back from there may be from an older
 * version of the site, cut short, or edited by hand, so every piece is checked and put right as it is read:
 * a bad line or card is left out, never shown with a wrong total and never allowed to break the page.
 */

export type BagLine = { id: number; size: string; qty: number };
export type SavedBag = { likes: number[]; bag: BagLine[]; cards: Record<number, ProductCard> };

export const EMPTY_BAG: SavedBag = { likes: [], bag: [], cards: {} };
/** Most dresses the likes keep. Adding more shows a message instead (nothing already liked is dropped). */
export const MAX_LIKES = 200;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) !== 0;
const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

/**
 * A dress sold in one size for everybody (saree): its card lists no sizes while it is on sale. (A sized dress
 * whose sizes all sold out lists none either, but it is not on sale.)
 */
export const freeSizeCard = (card: Pick<ProductCard, "sizes" | "inStock">) => card.inStock && card.sizes.length === 0;

/** A dress card as the shop sends it, or null when it is not one. Unknown fields are dropped. */
function cleanCard(raw: unknown): ProductCard | null {
  if (!isObject(raw)) return null;
  const { id, name, price, sizes, inStock, photo, fewLeft } = raw;
  if (!isId(id) || !isText(name, 200) || !name.trim()) return null;
  if (!Number.isSafeInteger(price) || (price as number) < 0) return null;
  if (!Array.isArray(sizes) || sizes.length > 30 || !sizes.every((s) => isText(s, 20))) return null;
  if (typeof inStock !== "boolean" || !(photo === null || isText(photo, 500))) return null;
  const card: ProductCard = { id, name, price: price as number, sizes: [...new Set(sizes as string[])], inStock, photo: photo as string | null };
  if (isObject(fewLeft)) {
    const few = Object.fromEntries(Object.entries(fewLeft).filter(([k, n]) => isText(k, 20) && Number.isSafeInteger(n) && (n as number) > 0));
    if (Object.keys(few).length) card.fewLeft = few as Record<string, number>;
  }
  return card;
}

/** Joins lines with the same dress and size; a line holds 1 to MAX_PIECES pieces. */
export function tidyLines(bag: BagLine[]): BagLine[] {
  const out: BagLine[] = [];
  for (const line of bag) {
    if (line.qty < 1) continue;
    const found = out.find((l) => l.id === line.id && l.size === line.size);
    if (found) found.qty = Math.min(MAX_PIECES, found.qty + line.qty);
    else out.push({ ...line, qty: Math.min(MAX_PIECES, line.qty) });
  }
  return out;
}

/**
 * The saved bag, checked and put right: bad cards and lines left out, a quantity that is not a whole number left
 * out, quantities capped, the same dress and size joined, and a size made up for a free-size dress removed.
 * Anything that cannot be read at all gives an empty bag.
 */
export function cleanSavedBag(raw: unknown): SavedBag {
  if (!isObject(raw) || !Array.isArray(raw.likes) || !Array.isArray(raw.bag) || !isObject(raw.cards)) return EMPTY_BAG;

  const cards: Record<number, ProductCard> = {};
  for (const value of Object.values(raw.cards)) {
    const card = cleanCard(value);
    if (card) cards[card.id] = card;
  }

  const lines: BagLine[] = [];
  for (const l of raw.bag.slice(0, 200)) {
    if (!isObject(l) || !isId(l.id) || !cards[l.id]) continue;
    const qty = l.qty;
    if (!Number.isSafeInteger(qty) || (qty as number) < 1) continue;
    const card = cards[l.id]!;
    const size = isText(l.size, 20) ? l.size : "";
    // A free-size dress never has a size (an older bag once gave it one like "S").
    lines.push({ id: l.id, size: freeSizeCard(card) ? "" : size, qty: qty as number });
  }

  const likes = [...new Set(raw.likes.filter((id): id is number => isId(id) && Boolean(cards[id])))].slice(0, MAX_LIKES);
  // Keep only the cards something still points at.
  const bag = tidyLines(lines);
  const used = new Set([...likes, ...bag.map((l) => l.id)]);
  return { likes, bag, cards: Object.fromEntries(Object.entries(cards).filter(([id]) => used.has(Number(id)))) };
}
