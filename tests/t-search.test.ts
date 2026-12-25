import { describe, expect, it } from "vitest";
import { markMatch, matchesSearch, plainWord, searchSuggestions } from "@/lib/search";
import { filterShop, NO_FILTER, parseShopQuery, shopQueryString } from "@/lib/shop-filter";

describe("forgiving spellings", () => {
  it.each([
    ["Kurthis", "kurti"], ["kurtis", "kurti"], ["KURTI", "kurti"], ["kurthi", "kurti"],
    ["saree", "sari"], ["sarees", "sari"], ["sari", "sari"],
    ["Cotton", "cotton"], ["silks", "silk"], ["Rayon", "rayon"], ["2026", "2026"], ["café", "cafe"], ["", ""],
  ])("%s -> %s", (w, want) => {
    expect(plainWord(w)).toBe(want);
  });
});

const items = [
  { productId: 1, title: "Maroon Paisley Full Kurthi", collectionName: "Kurtis", collection: "kurtis", fabric: "Cotton", colourName: "Maroon", tags: ["Block print"], subcategories: ["full-kurthi"], price: 999 },
  { productId: 2, title: "Olive Dori", collectionName: "Kurtis", collection: "kurtis", fabric: "Rayon", colourName: "Olive", tags: [], subcategories: ["short-kurthi"], price: 829 },
  { productId: 3, title: "Rust Lotus", collectionName: "Raw Silks", collection: "raw-silks", fabric: "Raw silk", colourName: "Rust", tags: ["Embroidery"], subcategories: [], price: 949 },
  { productId: 4, title: "Butta Saree", collectionName: "Sarees", collection: "sarees", fabric: "Silk cotton", colourName: "", tags: [], subcategories: [], price: 0 },
];

describe("what a search finds", () => {
  it.each([
    ["kurthis", [1, 2]],
    ["kurti", [1, 2]],
    ["kur", [1, 2]],
    ["cotton", [1, 4]],
    ["maroon kurti", [1]],
    ["short", [2]],
    ["silk", [3, 4]],
    ["sari", [4]],
    ["sarees", [4]],
    ["embroidery", [3]],
    ["blue", []],
    ["", [1, 2, 3, 4]],
    ["   ", [1, 2, 3, 4]],
    ["<script>", []],
  ])("%j", (q, want) => {
    expect(items.filter((i) => matchesSearch(i, q)).map((i) => i.productId)).toEqual(want);
  });

  it("the shop list keeps its other filters with a search", () => {
    expect(filterShop(items, [1, 2, 3, 4], { ...NO_FILTER, q: "kurti", max: 900 }).map((i) => i.productId)).toEqual([2]);
  });
});

describe("suggestions while typing", () => {
  it("nothing typed: nothing suggested", () => expect(searchSuggestions(items, "  ")).toEqual([]));
  it("collections come first, then varieties, then dress names", () => {
    const s = searchSuggestions(items, "kurt");
    expect(s[0]).toEqual({ text: "Kurtis", kind: "Collection", count: 2 });
    expect(s.map((x) => x.text)).toContain("Full Kurthi");
    expect(s.map((x) => x.kind).at(-1)).toBe("Dress");
  });
  it("every suggestion finds at least one dress, with the right count", () => {
    for (const q of ["k", "s", "co", "ma", "r"]) {
      for (const s of searchSuggestions(items, q)) {
        expect(s.count).toBe(items.filter((i) => matchesSearch(i, s.text)).length);
        expect(s.count).toBeGreaterThan(0);
      }
    }
  });
  it("no repeats, at most the number asked for", () => {
    const s = searchSuggestions(items, "s", 5);
    expect(s.length).toBeLessThanOrEqual(5);
    expect(new Set(s.map((x) => x.text.toLowerCase())).size).toBe(s.length);
  });
  it("a misspelled word still suggests", () => expect(searchSuggestions(items, "kurthis")[0]?.text).toBe("Kurtis"));
  it("nothing matching: none", () => expect(searchSuggestions(items, "zzz")).toEqual([]));
});

describe("bold for the typed part", () => {
  it.each([
    ["Kurtis", "kur", [{ text: "Kur", hit: true }, { text: "tis", hit: false }]],
    ["Kurtis", "kurthis", [{ text: "Kurti", hit: true }, { text: "s", hit: false }]],
    ["Maroon Kurtis", "kurti", [{ text: "Maroon", hit: false }, { text: " ", hit: false }, { text: "Kurti", hit: true }, { text: "s", hit: false }]],
    ["Olive", "", [{ text: "Olive", hit: false }]],
  ])("%s / %s", (text, q, want) => {
    expect(markMatch(text, q)).toEqual(want);
  });
});

describe("the search in the shop's address", () => {
  it.each([
    [{ q: "kurti" }, "kurti"],
    [{ q: "  maroon   kurti  " }, "maroon kurti"],
    [{ q: ["a", "b"] }, ""],
    [{ q: "x".repeat(200) }, "x".repeat(60)],
    [{}, ""],
  ])("%j", (params, want) => {
    expect(parseShopQuery(params).q).toBe(want);
  });
  it("round trip", () => {
    const q = { ...NO_FILTER, q: "maroon kurti", size: "M" };
    expect(parseShopQuery(Object.fromEntries(new URLSearchParams(shopQueryString(q))))).toEqual(q);
  });
});
