import { describe, expect, it } from "vitest";
import { deliveryFor, deliveryRuleText, freeDeliveryText, isRunning, priceToday, shortDate, todayInIndia } from "@/lib/pricing";

/* Every rupee the shopper will pay online is worked out here: these must never drift. */

describe("todayInIndia: offers start and end on India days, whatever the server's clock zone", () => {
  it.each([
    ["2026-12-24T18:29:59Z", "2026-12-24"], // 23:59:59 IST
    ["2026-12-24T18:30:00Z", "2026-12-25"], // 00:00 IST
    ["2026-12-31T18:30:00Z", "2027-01-01"], // New year in India before UTC
    ["2026-02-28T18:30:00Z", "2026-03-01"],
    ["2028-02-28T18:30:00Z", "2028-02-29"], // leap day
    ["2026-06-15T06:00:00Z", "2026-06-15"],
    ["2026-01-01T00:00:00Z", "2026-01-01"],
    ["2025-12-31T20:00:00Z", "2026-01-01"],
  ])("%s -> %s", (iso, want) => {
    expect(todayInIndia(new Date(iso))).toBe(want);
  });
});

describe("isRunning: both dates included, a missing date is open", () => {
  it.each([
    ["2026-12-25", null, null, true],
    ["2026-12-25", "2026-12-25", null, true],
    ["2026-12-25", null, "2026-12-25", true],
    ["2026-12-25", "2026-12-25", "2026-12-25", true],
    ["2026-12-25", "2026-12-26", null, false],
    ["2026-12-25", null, "2026-12-24", false],
    ["2026-12-25", "2026-12-01", "2026-12-31", true],
    ["2026-12-25", "2027-01-01", "2027-01-31", false],
    ["2026-12-25", "2026-11-01", "2026-11-30", false],
    ["2027-01-01", "2026-12-31", "2027-01-01", true],
    ["2026-12-31", "2026-12-31", "2027-01-01", true],
    ["2026-01-09", "2026-01-10", "2026-01-20", false],
  ])("today %s, from %s to %s -> %s", (today, starts, ends, want) => {
    expect(isRunning(today, starts, ends)).toBe(want);
  });
});

const dress = (over: Partial<Parameters<typeof priceToday>[0]> = {}) => ({
  price: 1000, mrp: 0, offerPrice: 0, offerStarts: null, offerEnds: null, ...over,
});
const coll = (discountPercent: number, discountStarts: string | null = null, discountEnds: string | null = null) => ({ discountPercent, discountStarts, discountEnds });
const T = "2026-12-25";

describe("priceToday", () => {
  it.each([
    ["plain price", dress(), null, { price: 1000, mrp: 0 }],
    ["MRP above the price is crossed out", dress({ mrp: 1500 }), null, { price: 1000, mrp: 1500 }],
    ["MRP equal to the price is not crossed out", dress({ mrp: 1000 }), null, { price: 1000, mrp: 0 }],
    ["MRP below the price is ignored", dress({ mrp: 500 }), null, { price: 1000, mrp: 0 }],
    ["no price is Ask price", dress({ price: 0, mrp: 900 }), null, { price: 0, mrp: 0 }],
    ["running offer with no dates", dress({ offerPrice: 800 }), null, { price: 800, mrp: 1000 }],
    ["offer ends today: still on", dress({ offerPrice: 800, offerEnds: T }), null, { price: 800, mrp: 1000, offerEnds: T }],
    ["offer ended yesterday", dress({ offerPrice: 800, offerEnds: "2026-12-24" }), null, { price: 1000, mrp: 0 }],
    ["offer starts tomorrow", dress({ offerPrice: 800, offerStarts: "2026-12-26" }), null, { price: 1000, mrp: 0 }],
    ["offer starts today", dress({ offerPrice: 800, offerStarts: T }), null, { price: 800, mrp: 1000 }],
    ["offer above the price is ignored", dress({ offerPrice: 1200 }), null, { price: 1000, mrp: 0 }],
    ["offer equal to the price is ignored", dress({ offerPrice: 1000 }), null, { price: 1000, mrp: 0 }],
    ["offer with MRP: MRP stays crossed out", dress({ mrp: 1500, offerPrice: 800 }), null, { price: 800, mrp: 1500 }],
    ["collection 20% off", dress(), coll(20), { price: 800, mrp: 1000 }],
    ["collection 0% is no offer", dress(), coll(0), { price: 1000, mrp: 0 }],
    ["collection 100% is refused (never free)", dress(), coll(100), { price: 1000, mrp: 0 }],
    ["collection offer not started", dress(), coll(20, "2026-12-26"), { price: 1000, mrp: 0 }],
    ["collection offer ended", dress(), coll(20, null, "2026-12-24"), { price: 1000, mrp: 0 }],
    ["collection offer ending today shows its end", dress(), coll(20, null, T), { price: 800, mrp: 1000, offerEnds: T }],
    ["the lower of dress and collection offers wins (collection)", dress({ offerPrice: 900 }), coll(20), { price: 800, mrp: 1000 }],
    ["the lower of dress and collection offers wins (dress)", dress({ offerPrice: 700 }), coll(20), { price: 700, mrp: 1000 }],
    ["collection rounds to whole rupees", dress({ price: 999 }), coll(15), { price: 849, mrp: 999 }],
    ["collection rounds half up", dress({ price: 5 }), coll(50), { price: 3, mrp: 5 }],
    ["collection never goes below ₹1", dress({ price: 1 }), coll(99), { price: 1, mrp: 0 }],
    ["collection on an Ask-price dress does nothing", dress({ price: 0 }), coll(50), { price: 0, mrp: 0 }],
    ["99% off a big price", dress({ price: 10000 }), coll(99), { price: 100, mrp: 10000 }],
  ])("%s", (_label, d, c, want) => {
    expect(priceToday(d, c, T)).toEqual(want);
  });

  it("always gives whole rupees, so paise (x100) is exact for online payment", () => {
    for (let price = 1; price <= 3000; price += 37) {
      for (const pct of [1, 5, 7, 10, 13, 15, 20, 25, 33, 50, 66, 75, 90, 99]) {
        const p = priceToday(dress({ price }), coll(pct), T).price;
        expect(Number.isInteger(p)).toBe(true);
        expect(Number.isInteger(p * 100)).toBe(true);
        expect(p).toBeGreaterThanOrEqual(1);
        expect(p).toBeLessThanOrEqual(price);
      }
    }
  });
});

describe("deliveryFor (₹60, free from ₹999)", () => {
  const rules = { deliveryFee: 60, freeDeliveryFrom: 999 };
  it.each([
    [1, true, 60],
    [500, true, 60],
    [998, true, 60],
    [999, true, 0], // exactly the free-delivery total
    [1000, true, 0],
    [25000, true, 0],
    [0, true, 0], // nothing priced
    [500, false, 0], // a price is still to be confirmed
    [1500, false, 0],
  ])("subtotal %d, fully priced %s -> %d", (subtotal, priced, want) => {
    expect(deliveryFor(subtotal, priced, rules)).toBe(want);
  });

  it.each([
    [{ deliveryFee: 0, freeDeliveryFrom: 0 }, 500, 0],
    [{ deliveryFee: 0, freeDeliveryFrom: 999 }, 500, 0],
    [{ deliveryFee: 80, freeDeliveryFrom: 0 }, 5000, 80], // never free
    [{ deliveryFee: -10, freeDeliveryFrom: 0 }, 500, 0], // a bad negative fee never lowers a total
    [{ deliveryFee: 50, freeDeliveryFrom: 1 }, 1, 0],
  ])("rules %o, subtotal %d -> %d", (r, subtotal, want) => {
    expect(deliveryFor(subtotal, true, r)).toBe(want);
  });
});

describe("delivery words match the rule", () => {
  it.each([
    [{ deliveryFee: 0, freeDeliveryFrom: 0 }, "Free delivery", "Delivery is free on every order."],
    [{ deliveryFee: 60, freeDeliveryFrom: 999 }, "Free delivery above ₹999", "Delivery is ₹60, and free when your order is ₹999 or more."],
    [{ deliveryFee: 60, freeDeliveryFrom: 0 }, null, "Delivery is ₹60 on every order."],
    [{ deliveryFee: 100, freeDeliveryFrom: 2500 }, "Free delivery above ₹2,500", "Delivery is ₹100, and free when your order is ₹2,500 or more."],
  ])("%o", (r, short, sentence) => {
    expect(freeDeliveryText(r)).toBe(short);
    expect(deliveryRuleText(r)).toBe(sentence);
  });
});

describe("shortDate", () => {
  it.each([
    ["2026-12-25", "25 Dec"],
    ["2026-01-01", "1 Jan"],
    ["2028-02-29", "29 Feb"],
    ["bad", "bad"],
    ["", ""],
  ])("%s -> %s", (day, want) => {
    expect(shortDate(day)).toBe(want);
  });
});
