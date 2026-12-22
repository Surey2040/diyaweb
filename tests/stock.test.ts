import { describe, expect, it } from "vitest";
import { moveStock, stockState, TAKES_STOCK } from "../src/lib/stock";

const SIZES = ["S", "M", "L"];

describe("stock counts", () => {
  it("marks sizes at 0 sold out and keeps the dress while any size is left", () => {
    expect(stockState(SIZES, { S: 0, M: 2, L: 1 })).toEqual({ soldOutSizes: ["S"], inStock: true });
  });

  it("takes the dress out when every size is at 0", () => {
    expect(stockState(SIZES, { S: 0, M: 0, L: 0 })).toEqual({ soldOutSizes: SIZES, inStock: false });
  });

  it("counts a free-size dress under one number", () => {
    expect(stockState([], { "": 3 }).inStock).toBe(true);
    expect(stockState([], { "": 0 }).inStock).toBe(false);
  });

  it("takes confirmed pieces off and puts cancelled ones back exactly", () => {
    const start = { S: 1, M: 2, L: 0 };
    const taken = moveStock(start, SIZES, [{ size: "M", qty: 2 }, { size: "S", qty: 1 }], -1);
    expect(taken).toEqual({ S: 0, M: 0, L: 0 });
    expect(stockState(SIZES, taken).inStock).toBe(false);
    expect(moveStock(taken, SIZES, [{ size: "M", qty: 2 }, { size: "S", qty: 1 }], 1)).toEqual(start);
  });

  it("leaves sizes it does not count alone", () => {
    expect(moveStock({ S: 2 }, ["S", "XL"], [{ size: "XL", qty: 1 }], -1)).toEqual({ S: 2 });
  });

  it("treats confirmed, sent and done as taken; new and cancelled as not", () => {
    expect(["new", "confirmed", "sent", "done", "cancelled"].filter((s) => TAKES_STOCK.has(s))).toEqual(["confirmed", "sent", "done"]);
  });
});
