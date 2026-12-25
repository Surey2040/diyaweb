import { describe, expect, it } from "vitest";
import { FEW_LEFT, fewLeftOf, moveStock, stockKey, stockState, TAKES_STOCK } from "@/lib/stock";
import { filterShop, NO_FILTER, parseShopQuery, priceSteps, shopQueryString, sizeOptions, sizesLeft, type ShopItem, type ShopQuery } from "@/lib/shop-filter";
import { MAX_PIECES, piecesIn } from "@/lib/order-rules";

const SIZES = ["S", "M", "L"];

describe("stockKey", () => {
  it.each([
    [SIZES, "M", "M"],
    [SIZES, "", ""],
    [[], "M", ""], // a free-size dress counts under ""
    [[], "", ""],
  ])("%o %s -> %s", (sizes, size, want) => {
    expect(stockKey(sizes, size)).toBe(want);
  });
});

describe("stockState", () => {
  it.each([
    [SIZES, { S: 2, M: 0, L: 5 }, { soldOutSizes: ["M"], inStock: true }],
    [SIZES, { S: 0, M: 0, L: 0 }, { soldOutSizes: ["S", "M", "L"], inStock: false }],
    [SIZES, { S: 1 }, { soldOutSizes: ["M", "L"], inStock: true }], // a missing size counts as 0
    [SIZES, {}, { soldOutSizes: ["S", "M", "L"], inStock: false }],
    [SIZES, { S: -1, M: 3, L: 3 }, { soldOutSizes: ["S"], inStock: true }],
    [[], { "": 4 }, { soldOutSizes: [], inStock: true }],
    [[], { "": 0 }, { soldOutSizes: [], inStock: false }],
    [[], {}, { soldOutSizes: [], inStock: false }],
  ])("%o %o", (sizes, stock, want) => {
    expect(stockState(sizes, stock)).toEqual(want);
  });
});

describe("moveStock", () => {
  it.each([
    ["takes an order's pieces", { S: 5, M: 5 }, SIZES, [{ size: "S", qty: 2 }], -1, { S: 3, M: 5 }],
    ["puts them back", { S: 3, M: 5 }, SIZES, [{ size: "S", qty: 2 }], 1, { S: 5, M: 5 }],
    ["several lines", { S: 5, M: 5, L: 5 }, SIZES, [{ size: "S", qty: 1 }, { size: "L", qty: 4 }], -1, { S: 4, M: 5, L: 1 }],
    ["same size twice", { M: 5 }, SIZES, [{ size: "M", qty: 1 }, { size: "M", qty: 2 }], -1, { M: 2 }],
    ["a size it does not count is left alone", { S: 5 }, SIZES, [{ size: "XL", qty: 2 }], -1, { S: 5 }],
    ["free size counts under ''", { "": 3 }, [], [{ size: "", qty: 1 }], -1, { "": 2 }],
    ["free size ignores a size sent with it", { "": 3 }, [], [{ size: "M", qty: 1 }], -1, { "": 2 }],
  ] as const)("%s", (_l, stock, sizes, items, sign, want) => {
    expect(moveStock({ ...stock }, [...sizes], items.map((i) => ({ ...i })), sign)).toEqual(want);
  });

  it("never changes the stock it was given", () => {
    const stock = { S: 5 };
    moveStock(stock, SIZES, [{ size: "S", qty: 5 }], -1);
    expect(stock).toEqual({ S: 5 });
  });

  it("take then give back is the same count", () => {
    const start = { S: 7, M: 3, L: 9 };
    const lines = [{ size: "S", qty: 2 }, { size: "M", qty: 3 }, { size: "L", qty: 1 }];
    expect(moveStock(moveStock(start, SIZES, lines, -1), SIZES, lines, 1)).toEqual(start);
  });
});

describe("fewLeftOf (the last pieces are asked for on WhatsApp)", () => {
  it.each([
    [SIZES, null, undefined],
    [SIZES, { S: 10, M: 10, L: 10 }, undefined],
    [SIZES, { S: 1, M: 10, L: 2 }, { S: 1, L: 2 }],
    [SIZES, { S: 0, M: 3, L: 2 }, { L: 2 }], // sold out (0) is not "few left"
    [SIZES, { S: FEW_LEFT, M: FEW_LEFT + 1 }, { S: FEW_LEFT }],
    [[], { "": 1 }, { "": 1 }],
    [[], { "": 5 }, undefined],
  ])("%o %o", (sizes, stock, want) => {
    expect(fewLeftOf(sizes, stock)).toEqual(want);
  });

  it("orders keep their pieces from new to done, never when cancelled", () => {
    expect([...TAKES_STOCK].sort()).toEqual(["confirmed", "done", "new", "sent"]);
    expect(TAKES_STOCK.has("cancelled")).toBe(false);
  });
});

describe("piecesIn and the 20-piece limit", () => {
  it.each([
    [[], 0],
    [[{ qty: 1 }], 1],
    [[{ qty: 3 }, { qty: 4 }], 7],
    [Array.from({ length: 20 }, () => ({ qty: 1 })), 20],
  ])("%o -> %d", (bag, want) => {
    expect(piecesIn(bag)).toBe(want);
  });
  it("is 20", () => expect(MAX_PIECES).toBe(20));
});

/* ---------- /shop filters ---------- */
const items: (ShopItem & { name: string })[] = [
  { name: "a", productId: 1, price: 799, sizes: ["S", "M", "L"], soldOutSizes: ["S"], collection: "kurtis" },
  { name: "b", productId: 2, price: 1299, sizes: ["M", "XL"], collection: "raw-silks" },
  { name: "c", productId: 3, price: 0, sizes: [], collection: "saree" },
  { name: "d", productId: 4, price: 499, sizes: ["XXL"], collection: "kurtis", soldOut: true },
  { name: "e", productId: 5, price: 999, sizes: ["XS", "M"], collection: "cotton" },
  { name: "f", productId: 6, price: 1999, sizes: ["L"], collection: "kurtis" },
];
const names = (list: { name: string }[]) => list.map((i) => i.name).join("");
const q = (over: Partial<ShopQuery> = {}): ShopQuery => ({ ...NO_FILTER, ...over });

describe("sizesLeft and sizeOptions", () => {
  it.each([
    [items[0]!, ["M", "L"]],
    [items[1]!, ["M", "XL"]],
    [items[2]!, []],
    [items[3]!, []], // sold out: no sizes to buy
  ])("%o", (item, want) => {
    expect(sizesLeft(item)).toEqual(want);
  });

  it("lists every size still on sale, smallest first", () => {
    expect(sizeOptions(items)).toEqual(["XS", "M", "L", "XL"]);
  });
  it("keeps unknown sizes after the known ones", () => {
    expect(sizeOptions([{ sizes: ["Free", "M", "32"] }])).toEqual(["M", "Free", "32"]);
  });
  it("gives nothing for an empty list", () => expect(sizeOptions([])).toEqual([]));
});

describe("priceSteps", () => {
  it.each([
    [[], []],
    [[{ price: 500 }], []],
    [[{ price: 500 }, { price: 0 }], []],
    [[{ price: 500 }, { price: 1000 }], [500, 750]],
    [[{ price: 749 }, { price: 1500 }], [750, 1000, 1250]],
    [[{ price: 300 }, { price: 3000 }], [500, 1000, 1500, 2000, 2500]], // wide range: ₹500 steps
    [[{ price: 1000 }, { price: 1000 }], []],
  ])("%o -> %o", (list, want) => {
    expect(priceSteps(list)).toEqual(want);
  });
});

describe("parseShopQuery never trusts the address bar", () => {
  it.each([
    [{}, NO_FILTER],
    [{ collection: "kurtis", size: "M", max: "1000", sort: "price-asc" }, { collection: "kurtis", size: "M", max: 1000, sort: "price-asc", q: "" }],
    [{ sort: "hacker" }, NO_FILTER],
    [{ sort: "__proto__" }, NO_FILTER],
    [{ sort: "toString" }, NO_FILTER],
    [{ max: "-5" }, NO_FILTER],
    [{ max: "abc" }, NO_FILTER],
    [{ max: "1e3" }, { ...NO_FILTER, max: 1000 }],
    [{ max: "12.5" }, NO_FILTER],
    [{ max: "99999999" }, NO_FILTER],
    [{ max: ["100", "200"] }, NO_FILTER],
    [{ collection: ["a", "b"] }, NO_FILTER],
    [{ collection: "x".repeat(500) }, { ...NO_FILTER, collection: "x".repeat(60) }],
  ])("%o", (params, want) => {
    expect(parseShopQuery(params)).toEqual(want);
  });
});

describe("shopQueryString", () => {
  it.each([
    [NO_FILTER, ""],
    [q({ collection: "kurtis" }), "?collection=kurtis"],
    [q({ size: "M", max: 999 }), "?size=M&max=999"],
    [q({ sort: "newest" }), "?sort=newest"],
    [q({ collection: "a b&c" }), "?collection=a+b%26c"],
  ])("%o -> %s", (query, want) => {
    expect(shopQueryString(query)).toBe(want);
  });

  it.each([q(), q({ collection: "kurtis", size: "XL", max: 1500, sort: "price-desc" }), q({ sort: "newest", size: "S" })])("round trip %o", (query) => {
    const params = Object.fromEntries(new URLSearchParams(shopQueryString(query)));
    expect(parseShopQuery(params)).toEqual(query);
  });
});

describe("filterShop", () => {
  const ranked = [6, 5, 4, 3, 2, 1];
  it.each([
    ["recommended follows the ranking, sold out last", q(), "fecbad"],
    ["newest keeps the catalog order, sold out last", q({ sort: "newest" }), "abcefd"],
    ["price low to high, Ask price after priced, sold out last", q({ sort: "price-asc" }), "aebfcd"],
    ["price high to low", q({ sort: "price-desc" }), "fbeacd"],
    ["one collection", q({ collection: "kurtis" }), "fad"],
    ["a size only lists dresses with it left", q({ size: "M" }), "eba"],
    ["a sold-out size is not offered", q({ size: "S" }), ""],
    ["a size on a sold-out dress is not offered", q({ size: "XXL" }), ""],
    ["max price leaves out Ask price", q({ max: 1000 }), "ead"],
    ["max price is inclusive", q({ max: 799 }), "ad"],
    ["everything together", q({ collection: "kurtis", size: "L", max: 2000, sort: "price-asc" }), "af"],
    ["an unknown collection shows nothing", q({ collection: "nope" }), ""],
  ])("%s", (_l, query, want) => {
    expect(names(filterShop(items, ranked, query))).toBe(want);
  });

  it("never changes the list it was given", () => {
    const copy = [...items];
    filterShop(items, ranked, q({ sort: "price-desc" }));
    expect(items).toEqual(copy);
  });

  it("dresses missing from the ranking come after ranked ones, newest first", () => {
    expect(names(filterShop(items, [5], q()))).toBe("eabcfd");
  });
});
