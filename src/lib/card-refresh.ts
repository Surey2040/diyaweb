import type { ProductCard } from "./queries";

/** The most ids /api/products takes in one request. More is refused with 400, never cut short silently. */
export const MAX_IDS_PER_REQUEST = 100;
/** The bag and likes ask in chunks of this many, well inside the limit. */
export const IDS_PER_CHUNK = 50;

/**
 * Fresh cards for `ids`, asked for in chunks. `checked` holds only the ids of chunks that got an answer:
 * an id is gone only if the server was asked about it and did not return it. A failed chunk proves nothing,
 * so its ids are left alone.
 */
export async function fetchCards(
  ids: number[],
  getChunk: (chunk: number[]) => Promise<ProductCard[] | null>,
): Promise<{ cards: Record<number, ProductCard>; checked: Set<number> }> {
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_CHUNK) chunks.push(ids.slice(i, i + IDS_PER_CHUNK));
  const answers = await Promise.all(chunks.map((chunk) => getChunk(chunk).catch(() => null)));
  const cards: Record<number, ProductCard> = {};
  const checked = new Set<number>();
  answers.forEach((answer, i) => {
    if (!answer) return;
    for (const id of chunks[i]!) checked.add(id);
    for (const card of answer) cards[card.id] = card;
  });
  return { cards, checked };
}

/** Drops from likes and bag only the dresses the server said are gone (and the old built-in ids below 1). */
export function dropGone<T extends { likes: number[]; bag: { id: number }[] }>(
  state: T,
  checked: Set<number>,
  cards: Record<number, ProductCard>,
): T {
  const gone = (id: number) => id < 1 || (checked.has(id) && !cards[id]);
  return { ...state, likes: state.likes.filter((id) => !gone(id)), bag: state.bag.filter((l) => !gone(l.id)) };
}
