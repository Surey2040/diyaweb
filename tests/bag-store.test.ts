import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductCard } from "@/lib/queries";

/* The bag keeps itself in localStorage (one copy shared by every tab): a plain in-memory one stands in here. */
const saved = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => saved.get(k) ?? null,
  setItem: (k: string, v: string) => void saved.set(k, v),
  removeItem: (k: string) => void saved.delete(k),
});

const card = (id: number, price = 500): ProductCard => ({ id, name: `Dress ${id}`, price, sizes: ["M", "L"], inStock: true, photo: null });

/** A fresh copy of the store, as a newly opened tab has. */
async function freshStore() {
  vi.resetModules();
  return import("@/components/bag-store");
}
const savedBag = () => JSON.parse(saved.get("diya-closet") ?? "null")?.bag as { id: number; size: string; qty: number }[];

beforeEach(() => saved.clear());

describe("after an order", () => {
  it("takes out only what was ordered: a dress added in another tab meanwhile stays", async () => {
    const tabA = await freshStore();
    tabA.addToBag(card(1), "M");
    tabA.addToBag(card(1), "M");
    const ordered = [{ id: 1, size: "M", qty: 2 }];

    // Tab B adds a dress, and one more M of dress 1, while tab A is placing its order.
    const tabB = await freshStore();
    tabB.addToBag(card(2), "L");
    tabB.addToBag(card(1), "M");

    // Tab A hears about the change (the storage event resets its copy), then its order is saved.
    const tabAAgain = await freshStore();
    tabAAgain.removeOrdered(ordered);
    expect(savedBag()).toEqual([{ id: 1, size: "M", qty: 1 }, { id: 2, size: "L", qty: 1 }]);
  });
});

describe("refreshing prices and stock", () => {
  it("keeps the newest answer when two refreshes overlap and the older one comes back last", async () => {
    const store = await freshStore();
    store.addToBag(card(1, 500), "M");

    const answers: ((cards: ProductCard[]) => void)[] = [];
    vi.stubGlobal("fetch", () => new Promise((resolve) => {
      answers.push((cards) => resolve({ ok: true, json: async () => cards }));
    }));
    const first = store.refreshCards();
    const second = store.refreshCards();
    // The newer refresh answers first with today's price; the older, slower one answers last with an old price.
    answers[1]!([card(1, 650)]);
    await second;
    answers[0]!([card(1, 500)]);
    await first;

    expect(JSON.parse(saved.get("diya-closet")!).cards["1"].price).toBe(650);
    vi.unstubAllGlobals();
    vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) });
  });
});

describe("the bag limit", () => {
  it("stops at the most one order may hold", async () => {
    const { MAX_PIECES } = await import("@/lib/order-rules");
    const store = await freshStore();
    for (let i = 1; i <= MAX_PIECES; i++) expect(store.addToBag(card(i), "M")).toBe(true);
    expect(store.addToBag(card(99), "M")).toBe(false);
    expect(savedBag()).toHaveLength(MAX_PIECES);
  });

  it("never gives a free-size dress a size", async () => {
    const store = await freshStore();
    store.addToBag({ ...card(5), sizes: [] }, "S");
    expect(savedBag()).toEqual([{ id: 5, size: "", qty: 1 }]);
  });
});
