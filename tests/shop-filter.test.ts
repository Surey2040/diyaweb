import { describe, expect, it } from "vitest";
import { filterShop, NO_FILTER, parseShopQuery, priceSteps, shopQueryString, sizeOptions, type ShopItem } from "@/lib/shop-filter";

// Newest first, like the catalog.
const items: (ShopItem & { productId: number })[] = [
  { productId: 1, price: 0, sizes: ["M"], collection: "saree" },
  { productId: 2, price: 900, sizes: ["S", "M", "L"], soldOutSizes: ["M"], collection: "kurtis" },
  { productId: 3, price: 700, sizes: ["XL", "S"], collection: "kurtis", soldOut: true },
  { productId: 4, price: 1200, sizes: ["M", "XXL"], collection: "cotton" },
  { productId: 5, price: 650, sizes: ["L"], collection: "kurtis" },
];
const ranked = [4, 2, 5, 1, 3];
const ids = (q: Partial<typeof NO_FILTER>) => filterShop(items, ranked, { ...NO_FILTER, ...q }).map((i) => i.productId);

describe("/shop filters and sorts", () => {
  it("shows every dress in the recommended order with nothing picked, sold out last", () => {
    expect(ids({})).toEqual([4, 2, 5, 1, 3]);
  });

  it("filters by collection, by a size still on sale, and by price (Ask price has none)", () => {
    expect(ids({ collection: "kurtis" })).toEqual([2, 5, 3]);
    expect(ids({ size: "M" })).toEqual([4, 1]); // 2 sold out of M
    expect(ids({ size: "S" })).toEqual([2]); // 3 is sold out
    expect(ids({ max: 900 })).toEqual([2, 5, 3]);
  });

  it("sorts by price with Ask price after priced and sold out still last; newest keeps the catalog's order", () => {
    expect(ids({ sort: "price-asc" })).toEqual([5, 2, 4, 1, 3]);
    expect(ids({ sort: "price-desc" })).toEqual([4, 2, 5, 1, 3]);
    expect(ids({ sort: "newest" })).toEqual([1, 2, 4, 5, 3]);
  });

  it("offers only sizes still on sale, smallest first, and price steps inside the range", () => {
    expect(sizeOptions(items)).toEqual(["S", "M", "L", "XXL"]);
    expect(priceSteps(items)).toEqual([750, 1000]);
    expect(priceSteps([items[0]!])).toEqual([]);
  });

  it("reads and writes the address bar, ignoring junk", () => {
    const q = parseShopQuery({ collection: "kurtis", size: "M", max: "1000", sort: "price-asc" });
    expect(q).toEqual({ collection: "kurtis", size: "M", max: 1000, sort: "price-asc", q: "" });
    expect(shopQueryString(q)).toBe("?collection=kurtis&size=M&max=1000&sort=price-asc");
    expect(parseShopQuery({ max: "-5", sort: "evil", size: ["a", "b"] })).toEqual(NO_FILTER);
    expect(shopQueryString(NO_FILTER)).toBe("");
  });
});
