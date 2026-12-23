import { describe, expect, it } from "vitest";
import { rankDresses, type RankFacts } from "@/lib/ranking";

const day = (d: number) => new Date(Date.UTC(2026, 0, d));
const dress = (id: number, f: Partial<RankFacts> = {}): RankFacts => ({ id, inStock: true, isNew: false, sold: 0, price: 500, createdAt: day(1), ...f });
const order = (list: RankFacts[]) => rankDresses(list, (d) => d).map((d) => d.id);

describe("the shop's dress order", () => {
  it("puts sold out last, whatever else it has going for it", () => {
    expect(order([dress(1, { inStock: false, isNew: true, sold: 50, createdAt: day(9) }), dress(2)])).toEqual([2, 1]);
  });

  it("puts the owner's pins first, in their order, even above stock", () => {
    expect(order([dress(1), dress(2, { pin: 2 }), dress(3, { pin: 0 })])).toEqual([3, 2, 1]);
  });

  it("then new arrivals, then what sold more, then priced before Ask price, then newest", () => {
    const list = [
      dress(1, { price: 0, createdAt: day(9) }), // Ask price, newest
      dress(2, { createdAt: day(2) }),
      dress(3, { sold: 4 }),
      dress(4, { isNew: true }),
      dress(5, { createdAt: day(5) }),
    ];
    expect(order(list)).toEqual([4, 3, 5, 2, 1]);
  });

  it("leaves the list it was given alone", () => {
    const list = [dress(1, { inStock: false }), dress(2)];
    order(list);
    expect(list.map((d) => d.id)).toEqual([1, 2]);
  });
});
