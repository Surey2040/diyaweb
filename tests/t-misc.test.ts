import { describe, expect, it } from "vitest";
import { dressIdFrom, dressPath, nameSlug } from "@/lib/dress-url";
import {
  availableSizesOf, careTiles, discountPercent, fewLeftFor, isFreeSize, isPlainClick, KURTI_CHART, preferredQuickSize, relatedItems, sizeChartFor,
} from "@/lib/quick-view";
import { compareDresses, rankDresses, type RankFacts } from "@/lib/ranking";
import { breadcrumbJsonLd, dressJsonLd, jsonLdScript } from "@/lib/structured-data";
import { createToken, isValidToken, sameText } from "@/lib/token";
import { clientIp } from "@/lib/client-ip";
import { shortText, siteOrigin } from "@/lib/site";
import { cleanSavedBag, EMPTY_BAG, freeSizeCard, MAX_LIKES, tidyLines } from "@/lib/saved-bag";
import { helpFaq, orderSteps } from "@/lib/help-content";
import type { ArrivalSlide } from "@/components/ArrivalsCarousel";

describe("dress addresses", () => {
  it.each([
    ["Maroon Paisley Kurti", "maroon-paisley-kurti"],
    ["Olive Dori!", "olive-dori"],
    ["  Café   Linen  ", "cafe-linen"],
    ["Co-ord Set (2 pc)", "co-ord-set-2-pc"],
    ["புடவை", ""],
    ["a".repeat(80), "a".repeat(60)],
    [`${"ab-".repeat(25)}x`, "ab-".repeat(20).replace(/-$/, "")],
  ])("nameSlug(%s)", (name, want) => {
    expect(nameSlug(name)).toBe(want);
  });

  it.each([
    [39, "Olive Dori", "/dress/olive-dori-39"],
    [7, "புடவை", "/dress/7"],
    [12, "", "/dress/12"],
  ])("dressPath(%d, %s)", (id, name, want) => {
    expect(dressPath(id, name)).toBe(want);
  });

  it.each([
    ["olive-dori-39", 39],
    ["39", 39],
    ["a-b-c-1", 1],
    ["OLIVE-12", 12],
    ["olive-dori", null],
    ["", null],
    ["0", null],
    ["-5", 5], // read as dress 5; the page then sends it on to the dress's real address
    ["olive-dori-39.html", null],
    ["2147483648", null], // above the database's biggest id
    ["2147483647", 2147483647],
    ["../../etc/passwd", null],
    ["12345678901", null], // 11 digits
    ["olive dori 39", null],
  ])("dressIdFrom(%s) -> %s", (part, want) => {
    expect(dressIdFrom(part)).toBe(want);
  });

  it("finds the dress again from its own address", () => {
    for (const [id, name] of [[1, "A"], [99, "Teal Embroidered"], [123456, "Kurti / Set"]] as const) {
      expect(dressIdFrom(dressPath(id, name).split("/").pop()!)).toBe(id);
    }
  });
});

describe("sizes", () => {
  it.each([
    [undefined, undefined, ["S", "M", "L", "XL", "XXL"]],
    [["S", "M"], ["S"], ["M"]],
    [[], undefined, []],
    [["M"], ["M"], []],
  ])("availableSizesOf(%o, %o)", (sizes, sold, want) => {
    expect(availableSizesOf(sizes, sold)).toEqual(want);
  });

  it.each([[undefined, false], [[], true], [["M"], false]])("isFreeSize(%o) -> %s", (sizes, want) => {
    expect(isFreeSize(sizes)).toBe(want);
  });

  it.each([
    [["S", "M", "L"], [], "M"],
    [["S", "M", "L"], ["M"], "S"],
    [["XL", "XXL"], [], "XL"],
    [["S"], ["S"], ""],
  ])("preferredQuickSize(%o, %o) -> %s", (sizes, sold, want) => {
    expect(preferredQuickSize(sizes, sold)).toBe(want);
  });

  it.each([
    [{ sizes: ["S", "M"], fewLeft: { M: 1 } }, "M", 1],
    [{ sizes: ["S", "M"], fewLeft: { M: 1 } }, "S", 0],
    [{ sizes: [], fewLeft: { "": 2 } }, "", 2],
    [{ sizes: [], fewLeft: { "": 2 } }, "M", 2], // free size ignores the size
    [{ sizes: ["M"] }, "M", 0],
  ])("fewLeftFor(%o, %s) -> %d", (card, size, want) => {
    expect(fewLeftFor(card, size)).toBe(want);
  });
});

describe("size chart only where it is right", () => {
  const s = (over: Partial<ArrivalSlide>) => ({ title: "Dress", collection: "", collectionName: "", subcategories: [], sizes: ["S", "M", "L"], ...over });
  it.each([
    ["a kurti by name", s({ title: "Olive Kurti" }), true],
    ["kurthi spelling", s({ title: "Maroon Kurthi" }), true],
    ["by collection", s({ collection: "kurtis" }), true],
    ["by collection name", s({ collectionName: "Kurtis" }), true],
    ["by variety", s({ subcategories: ["short-kurthi"] }), true],
    ["a tunic", s({ title: "Peacock Cotton Tunic" }), true],
    ["a saree has none", s({ title: "Silk Saree", sizes: [] }), false],
    ["a gown has none", s({ title: "Evening Gown" }), false],
    ["kids wear has none", s({ title: "Kids Frock" }), false],
    ["kurti in sizes the chart lacks", s({ title: "Kurti", sizes: ["32", "34"] }), false],
    ["kurti with no sizes given uses the default sizes", s({ title: "Kurti", sizes: undefined }), true],
  ])("%s", (_l, slide, want) => {
    expect(sizeChartFor(slide) === KURTI_CHART).toBe(want);
  });
});

describe("discountPercent", () => {
  it.each([
    [799, 1299, 38],
    [699, 1099, 36],
    [1000, 1000, 0],
    [1000, 900, 0],
    [0, 1000, 0],
    [500, undefined, 0],
    [undefined, 1000, 0],
    [1, 100, 99],
    [999, 1000, 0], // 0.1% rounds to 0
  ])("price %s, mrp %s -> %d%%", (price, mrp, want) => {
    expect(discountPercent(price, mrp)).toBe(want);
  });
});

describe("isPlainClick (cards open the quick view only on a plain click)", () => {
  const e = (over: object = {}) => ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over });
  it.each([
    [e(), true],
    [e({ button: 1 }), false],
    [e({ button: 2 }), false],
    [e({ ctrlKey: true }), false],
    [e({ metaKey: true }), false],
    [e({ shiftKey: true }), false],
    [e({ altKey: true }), false],
  ])("%o -> %s", (ev, want) => {
    expect(isPlainClick(ev)).toBe(want);
  });
});

describe("relatedItems", () => {
  const sl = (key: string, collection?: string, over: Partial<ArrivalSlide> = {}) =>
    ({ key, productId: Number(key), collection, collectionName: collection ? "Kurtis" : undefined, title: key, href: "", image: null, description: "", badge: "", fit: "cover", ...over }) as ArrivalSlide;
  const cat = [sl("1", "k"), sl("2", "k"), sl("3", "s"), sl("4", "k", { soldOut: true }), sl("5", "s"), sl("6", "k")];
  it("same collection first, never itself, never sold out", () => {
    const r = relatedItems(cat[0]!, cat);
    expect(r.heading).toBe("More from Kurtis");
    expect(r.items.map((i) => i.key)).toEqual(["2", "6", "3", "5"]);
  });
  it("a dress with no collection: anything else", () => {
    const r = relatedItems(sl("9"), cat, 3);
    expect(r.heading).toBe("You may also love");
    expect(r.items).toHaveLength(3);
  });
});

describe("care tiles", () => {
  it.each([
    ["Dry clean only", "🫧"],
    ["Do not bleach", "🚫"],
    ["Iron on reverse", "♨️"],
    ["Dry in shade", "🌤️"],
    ["Hand wash cold", "🧺"],
    ["Store folded", "🤍"],
    ["Handle with love", "✨"],
  ])("%s -> %s", (line, emoji) => {
    expect(careTiles([line])[0]).toEqual({ emoji, label: line });
  });
});

describe("ranking", () => {
  const f = (over: Partial<RankFacts>): RankFacts => ({ id: 1, pin: null, inStock: true, isNew: false, sold: 0, price: 500, createdAt: new Date("2026-01-01"), ...over });
  it.each([
    ["pinned first", f({ id: 1, pin: 1 }), f({ id: 2, isNew: true, sold: 99 }), -1],
    ["smaller pin first", f({ pin: 1 }), f({ pin: 2 }), -1],
    ["in stock before sold out", f({ inStock: true }), f({ inStock: false, isNew: true }), -1],
    ["new before old", f({ isNew: true }), f({ sold: 50 }), -1],
    ["sells more first", f({ sold: 5 }), f({ sold: 1 }), -1],
    ["priced before Ask price", f({ price: 100 }), f({ price: 0 }), -1],
    ["newer first", f({ createdAt: new Date("2026-06-01") }), f({ createdAt: new Date("2026-01-01") }), -1],
    ["bigger id breaks a full tie", f({ id: 9 }), f({ id: 3 }), -1],
  ])("%s", (_l, a, b, sign) => {
    expect(Math.sign(compareDresses(a, b))).toBe(sign);
    expect(Math.sign(compareDresses(b, a))).toBe(-sign);
  });

  it("rankDresses returns a new sorted array", () => {
    const list = [f({ id: 1 }), f({ id: 2, pin: 1 }), f({ id: 3, inStock: false })];
    const out = rankDresses(list, (x) => x);
    expect(out.map((x) => x.id)).toEqual([2, 1, 3]);
    expect(list.map((x) => x.id)).toEqual([1, 2, 3]);
  });
});

describe("Google data (Product, Offer, breadcrumb)", () => {
  const facts = { id: 39, name: "Olive Dori", description: "Soft cotton", collection: "Kurtis", price: 829, inStock: true, offerEnds: null, images: ["https://x/a.jpg"], url: "https://x/dress/olive-dori-39" };
  it("has an INR offer with the price and stock", () => {
    const j = dressJsonLd(facts) as Record<string, any>;
    expect(j["@type"]).toBe("Product");
    expect(j.offers).toMatchObject({ price: 829, priceCurrency: "INR", availability: "https://schema.org/InStock" });
  });
  it("sold out says OutOfStock", () => {
    expect((dressJsonLd({ ...facts, inStock: false }) as any).offers.availability).toBe("https://schema.org/OutOfStock");
  });
  it("an Ask-price dress has no made-up offer", () => {
    expect((dressJsonLd({ ...facts, price: 0 }) as any).offers).toBeUndefined();
  });
  it("a running offer gives priceValidUntil", () => {
    expect((dressJsonLd({ ...facts, offerEnds: "2026-12-31" }) as any).offers.priceValidUntil).toBe("2026-12-31");
  });
  it("leaves out empty fields", () => {
    const j = dressJsonLd({ ...facts, description: "", collection: null, images: [] }) as any;
    expect(j.description).toBeUndefined();
    expect(j.category).toBeUndefined();
    expect(j.image).toBeUndefined();
  });
  it("breadcrumbs are numbered from 1", () => {
    const b = breadcrumbJsonLd([{ name: "Home", url: "https://x/" }, { name: "Kurtis", url: "https://x/k" }]);
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });
  it.each([
    [{ name: "</script><script>alert(1)</script>" }],
    [{ name: "<!-- x" }],
    [{ name: "a<b" }],
  ])("a name typed in admin can never close the script tag: %o", (data) => {
    const out = jsonLdScript(data);
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual(data);
  });
});

describe("login token", () => {
  const SECRET = "s".repeat(40);
  it("a fresh token is valid", () => expect(isValidToken(createToken(SECRET, "pw-123456789", 60), SECRET, "pw-123456789")).toBe(true));
  it("an expired token is not", () => expect(isValidToken(createToken(SECRET, "pw", -1), SECRET, "pw")).toBe(false));
  it("a changed password logs everyone out", () => expect(isValidToken(createToken(SECRET, "old", 60), SECRET, "new")).toBe(false));
  it("a changed secret logs everyone out", () => expect(isValidToken(createToken(SECRET, "pw", 60), "t".repeat(40), "pw")).toBe(false));
  it.each([
    [undefined],
    [""],
    ["abc"],
    ["123.abc"],
    ["9999999999.sig.extra"],
    ["9999999999."],
    [".sig"],
  ])("rejects %s", (token) => {
    expect(isValidToken(token, SECRET, "pw")).toBe(false);
  });
  it("a forged expiry with someone else's signature fails", () => {
    const [, sig] = createToken(SECRET, "pw", 60).split(".");
    expect(isValidToken(`9999999999.${sig}`, SECRET, "pw")).toBe(false);
  });
  it.each([["a", "a", true], ["a", "b", false], ["", "", true], ["long", "lon", false]])("sameText(%s, %s) -> %s", (a, b, want) => {
    expect(sameText(a, b)).toBe(want);
  });
});

describe("clientIp: only addresses the host itself wrote", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it.each([
    ["nothing set up: no IP (no shared bucket)", h({ "x-forwarded-for": "1.2.3.4" }), {}, null],
    ["one proxy: the last address", h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), { TRUSTED_PROXY_COUNT: "1" }, "1.2.3.4"],
    ["two proxies", h({ "x-forwarded-for": "6.6.6.6, 1.2.3.4, 10.0.0.1" }), { TRUSTED_PROXY_COUNT: "2" }, "1.2.3.4"],
    ["fewer addresses than proxies", h({ "x-forwarded-for": "1.2.3.4" }), { TRUSTED_PROXY_COUNT: "2" }, null],
    ["a spoofed first address is ignored", h({ "x-forwarded-for": "evil, 1.2.3.4" }), { TRUSTED_PROXY_COUNT: "1" }, "1.2.3.4"],
    ["bad proxy count", h({ "x-forwarded-for": "1.2.3.4" }), { TRUSTED_PROXY_COUNT: "abc" }, null],
    ["CloudFront header without its port", h({ "cloudfront-viewer-address": "1.2.3.4:5678" }), { TRUSTED_IP_HEADER: "CloudFront-Viewer-Address" }, "1.2.3.4"],
    ["CloudFront IPv6", h({ "cloudfront-viewer-address": "2001:db8::1:443" }), { TRUSTED_IP_HEADER: "cloudfront-viewer-address" }, "2001:db8::1"],
    ["own header", h({ "x-real-ip": "9.9.9.9" }), { TRUSTED_IP_HEADER: "x-real-ip" }, "9.9.9.9"],
    ["own header missing", h({}), { TRUSTED_IP_HEADER: "x-real-ip" }, null],
    ["junk in the header", h({ "x-real-ip": "<script>" }), { TRUSTED_IP_HEADER: "x-real-ip" }, null],
    ["Vercel", h({ "x-vercel-forwarded-for": "5.5.5.5" }), { VERCEL: "1" }, "5.5.5.5"],
    ["IPv6 in brackets, upper case", h({ "x-real-ip": "[2001:DB8::1]" }), { TRUSTED_IP_HEADER: "x-real-ip" }, "2001:db8::1"],
  ])("%s", (_l, headers, env, want) => {
    expect(clientIp(headers, env)).toBe(want);
  });
});

describe("site address and short text", () => {
  it.each([
    ["https://diyacloset.in", "https://diyacloset.in"],
    ["https://diyacloset.in/", "https://diyacloset.in"],
    ["https://diyacloset.in/shop?x=1", "https://diyacloset.in"],
    ["http://localhost:3000", "http://localhost:3000"],
    ["diyacloset.in", null],
    ["ftp://diyacloset.in", null],
    ["javascript:alert(1)", null],
    ["", null],
    [undefined, null],
    ["  https://diyacloset.in  ", "https://diyacloset.in"],
  ])("siteOrigin(%s) -> %s", (v, want) => {
    expect(siteOrigin(v)).toBe(want);
  });

  it.each([
    ["short", 160, "short"],
    ["many   spaces\nand lines", 160, "many spaces and lines"],
  ])("shortText(%s)", (t, max, want) => {
    expect(shortText(t, max)).toBe(want);
  });
  it("cuts long text at a word, with an ellipsis, within the limit", () => {
    const out = shortText("word ".repeat(100), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

describe("saved bag from the browser (may be old, cut short or edited by hand)", () => {
  const card = (id: number, over: object = {}) => ({ id, name: `Dress ${id}`, price: 500, sizes: ["S", "M"], inStock: true, photo: null, ...over });
  const saved = (over: object = {}) => ({ likes: [], bag: [], cards: { 1: card(1), 2: card(2, { sizes: [] }) }, ...over });
  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a string", "hello"],
    ["an array", []],
    ["no cards", { likes: [], bag: [] }],
    ["likes not a list", { likes: "x", bag: [], cards: {} }],
  ])("unreadable (%s) gives an empty bag", (_l, raw) => {
    expect(cleanSavedBag(raw)).toEqual(EMPTY_BAG);
  });
  it.each([
    ["a good line", [{ id: 1, size: "M", qty: 2 }], [{ id: 1, size: "M", qty: 2 }]],
    ["zero pieces left out", [{ id: 1, size: "M", qty: 0 }], []],
    ["minus pieces left out", [{ id: 1, size: "M", qty: -4 }], []],
    ["half a piece left out", [{ id: 1, size: "M", qty: 1.5 }], []],
    ["quantity as text left out", [{ id: 1, size: "M", qty: "2" }], []],
    ["a huge quantity is capped at 20", [{ id: 1, size: "M", qty: 500 }], [{ id: 1, size: "M", qty: 20 }]],
    ["same dress and size joined", [{ id: 1, size: "M", qty: 2 }, { id: 1, size: "M", qty: 3 }], [{ id: 1, size: "M", qty: 5 }]],
    ["different sizes stay apart", [{ id: 1, size: "M", qty: 1 }, { id: 1, size: "S", qty: 1 }], [{ id: 1, size: "M", qty: 1 }, { id: 1, size: "S", qty: 1 }]],
    ["a dress with no card left out", [{ id: 99, size: "M", qty: 1 }], []],
    ["free size loses a made-up size", [{ id: 2, size: "S", qty: 1 }], [{ id: 2, size: "", qty: 1 }]],
    ["a size that is not text becomes empty", [{ id: 1, size: 5, qty: 1 }], [{ id: 1, size: "", qty: 1 }]],
    ["a line that is not an object left out", ["junk", 7, null], []],
  ])("%s", (_l, bag, want) => {
    expect(cleanSavedBag(saved({ bag })).bag).toEqual(want);
  });
  it.each([
    ["a negative price", { price: -1 }],
    ["a price as text", { price: "500" }],
    ["no name", { name: "  " }],
    ["sizes not a list", { sizes: "M" }],
    ["inStock not true/false", { inStock: "yes" }],
    ["id 0", { id: 0 }],
  ])("a card with %s is dropped", (_l, over) => {
    const out = cleanSavedBag({ likes: [5], bag: [{ id: 5, size: "S", qty: 1 }], cards: { 5: card(5, over) } });
    expect(out.bag).toEqual([]);
    expect(out.likes).toEqual([]);
  });
  it("likes: no repeats, only known dresses, at most MAX_LIKES", () => {
    const cards = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [i + 1, card(i + 1)]));
    const out = cleanSavedBag({ likes: [1, 1, 2, 999, ...Array.from({ length: 250 }, (_, i) => i + 1)], bag: [], cards });
    expect(new Set(out.likes).size).toBe(out.likes.length);
    expect(out.likes).not.toContain(999);
    expect(out.likes.length).toBe(MAX_LIKES);
  });
  it("drops cards nothing points at", () => {
    const out = cleanSavedBag(saved({ bag: [{ id: 1, size: "M", qty: 1 }] }));
    expect(Object.keys(out.cards)).toEqual(["1"]);
  });
  it("tidyLines caps a joined line at 20", () => {
    expect(tidyLines([{ id: 1, size: "M", qty: 15 }, { id: 1, size: "M", qty: 15 }])).toEqual([{ id: 1, size: "M", qty: 20 }]);
  });
  it.each([
    [{ sizes: [], inStock: true }, true],
    [{ sizes: [], inStock: false }, false],
    [{ sizes: ["M"], inStock: true }, false],
  ])("freeSizeCard(%o) -> %s", (c, want) => {
    expect(freeSizeCard(c)).toBe(want);
  });
});

describe("help words promise only what is true", () => {
  const withWa = { whatsapp: "919999999999", paymentMethods: "UPI" };
  const noWa = { whatsapp: "", paymentMethods: "" };
  it("says nothing is paid before the shop confirms", () => {
    expect(orderSteps(withWa).at(-1)?.text).toBe("Nothing is paid before that.");
    expect(orderSteps(withWa).at(-1)?.lead).toBe("Pay by UPI after we confirm.");
    expect(orderSteps(noWa).at(-1)?.lead).toBe("Pay after we confirm.");
  });
  it("without WhatsApp, the shop calls instead", () => {
    expect(orderSteps(noWa)[3]?.lead).toBe("We call you.");
    expect(helpFaq(noWa).some((f) => f.q.includes("Only one or two"))).toBe(false);
  });
  it("names the 20-piece limit", () => {
    expect(helpFaq(withWa).find((f) => f.q.includes("lot of pieces"))?.a).toContain("20 pieces");
  });
  it("does not mention a Buy now button the dress page no longer has", () => {
    const words = JSON.stringify([orderSteps(withWa), helpFaq(withWa)]);
    expect(words).not.toMatch(/buy now/i);
  });
});
