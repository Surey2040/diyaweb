import { describe, expect, it } from "vitest";
import { MAX_PIECES } from "@/lib/order-rules";
import { cleanSavedBag, EMPTY_BAG } from "@/lib/saved-bag";

const card = (id: number, over: object = {}) => ({ id, name: `Dress ${id}`, price: 500, sizes: ["M", "L"], inStock: true, photo: null, ...over });

describe("reading a saved bag", () => {
  it("gives an empty bag for anything that is not a bag at all", () => {
    for (const junk of [null, undefined, 42, "bag", [], { likes: "x", bag: [], cards: {} }, { likes: [], bag: {}, cards: {} }, { likes: [], bag: [] }]) {
      expect(cleanSavedBag(junk)).toEqual(EMPTY_BAG);
    }
  });

  it("joins the same dress and size, caps the pieces and drops lines that are not whole pieces", () => {
    const saved = {
      likes: [1, 1, "2", 99],
      bag: [
        { id: 1, size: "M", qty: 3 }, { id: 1, size: "M", qty: 4 }, // joined: 7
        { id: 1, size: "L", qty: 500 }, // capped
        { id: 2, size: "M", qty: "5" }, { id: 2, size: "L", qty: 1.5 }, { id: 2, size: "L", qty: -1 }, { id: 2, size: "L", qty: null }, // not pieces
        { id: 3, size: "M", qty: 1 }, // no card for it
        "junk", null, { size: "M", qty: 1 },
      ],
      cards: { 1: card(1), 2: card(2) },
    };
    expect(cleanSavedBag(saved)).toEqual({
      likes: [1],
      bag: [{ id: 1, size: "M", qty: 7 }, { id: 1, size: "L", qty: MAX_PIECES }],
      cards: { 1: card(1) },
    });
  });

  it("leaves out broken cards and the lines that use them", () => {
    const saved = {
      likes: [],
      bag: [1, 2, 3, 4, 5].map((id) => ({ id, size: "M", qty: 1 })),
      cards: { 1: card(1), 2: card(2, { price: "500" }), 3: card(3, { sizes: "M" }), 4: card(4, { name: "" }), 5: { id: 5 } },
    };
    expect(cleanSavedBag(saved).bag).toEqual([{ id: 1, size: "M", qty: 1 }]);
  });

  it("gives a bad size no size, and takes the made-up size off a free-size dress", () => {
    const saved = { likes: [], bag: [{ id: 1, size: 7, qty: 1 }, { id: 2, size: "S", qty: 1 }, { id: 2, size: "", qty: 2 }], cards: { 1: card(1), 2: card(2, { sizes: [] }) } };
    expect(cleanSavedBag(saved).bag).toEqual([{ id: 1, size: "", qty: 1 }, { id: 2, size: "", qty: 3 }]);
  });
});
