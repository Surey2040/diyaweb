import { describe, expect, it, vi } from "vitest";
import { dropGone, fetchCards, IDS_PER_CHUNK, MAX_IDS_PER_REQUEST } from "@/lib/card-refresh";
import type { ProductCard } from "@/lib/queries";

vi.mock("@/lib/queries", () => ({
  getCardsByIds: async (ids: number[]) => ids.map((id) => card(id)),
}));

const card = (id: number): ProductCard => ({ id, name: `Dress ${id}`, price: 500, sizes: [], inStock: true, photo: null });
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("bag and likes refresh with more than 100 ids", () => {
  it("asks in chunks and removes nothing that still exists (more than 100 ids refresh)", async () => {
    const likes = range(1, 130);
    const bag = [{ id: 125, size: "M", qty: 1 }, { id: 3, size: "", qty: 2 }];
    const asked: number[][] = [];
    const { cards, checked } = await fetchCards(likes, async (chunk) => { asked.push(chunk); return chunk.map(card); });

    expect(asked.every((c) => c.length <= IDS_PER_CHUNK)).toBe(true);
    expect(asked.flat().sort((a, b) => a - b)).toEqual(likes);
    const next = dropGone({ likes, bag }, checked, cards);
    expect(next.likes).toEqual(likes);
    expect(next.bag).toEqual(bag);
  });

  it("removes only a dress the server said is gone", async () => {
    const likes = range(1, 130);
    const bag = [{ id: 120, size: "M", qty: 1 }, { id: 121, size: "M", qty: 1 }];
    const { cards, checked } = await fetchCards(likes, async (chunk) => chunk.filter((id) => id !== 120).map(card));
    const next = dropGone({ likes, bag }, checked, cards);
    expect(next.likes).toEqual(likes.filter((id) => id !== 120));
    expect(next.bag.map((l) => l.id)).toEqual([121]);
  });

  it("keeps the ids of a chunk that failed (offline or server error)", async () => {
    const likes = range(1, 130);
    const { cards, checked } = await fetchCards(likes, async (chunk) => (chunk.includes(60) ? null : chunk.map(card)));
    expect(checked.has(60)).toBe(false);
    // Even if those dresses are not in `cards`, nothing from the failed chunk is dropped.
    expect(dropGone({ likes, bag: [] }, checked, cards).likes).toEqual(likes);
    const thrown = await fetchCards(likes, async (chunk) => { if (chunk.includes(1)) throw new Error("offline"); return chunk.map(card); });
    expect(dropGone({ likes, bag: [] }, thrown.checked, thrown.cards).likes).toEqual(likes);
  });

  it("the API refuses more than its limit instead of cutting the list short", async () => {
    const { GET } = await import("@/app/api/products/route");
    const ask = (ids: number[]) => GET(new Request(`http://shop.test/api/products?ids=${ids.join(",")}`));
    const tooMany = await ask(range(1, MAX_IDS_PER_REQUEST + 1));
    expect(tooMany.status).toBe(400);
    expect(await tooMany.json()).toMatchObject({ error: expect.stringMatching(/100 ids or fewer/) });
    const fine = await ask(range(1, MAX_IDS_PER_REQUEST));
    expect(fine.status).toBe(200);
    expect(await fine.json()).toHaveLength(MAX_IDS_PER_REQUEST);
  });
});
