import { describe, expect, it } from "vitest";
import { canMessage, cleanPhone, photoUrl, priceText, rupees, sizeLabel, slugify, STATUS_LABELS, whatsappUrl } from "@/lib/format";

/* Phone numbers decide where the shop sends every order confirmation (and, later, the payment link). */
describe("cleanPhone: Indian mobiles are accepted in every common way of writing them", () => {
  it.each([
    ["9876543210", "919876543210"],
    ["98765 43210", "919876543210"],
    ["98765-43210", "919876543210"],
    ["987.654.3210", "919876543210"],
    ["(98765) 43210", "919876543210"],
    ["09876543210", "919876543210"],
    ["919876543210", "919876543210"],
    ["+919876543210", "919876543210"],
    ["+91 98765 43210", "919876543210"],
    ["+91-98765-43210", "919876543210"],
    ["0091 98765 43210", "919876543210"],
    ["  9876543210  ", "919876543210"],
    ["6000000000", "916000000000"],
    ["7000000000", "917000000000"],
    ["8000000000", "918000000000"],
    ["9999999999", "919999999999"],
  ])("%s -> %s", (input, want) => {
    expect(cleanPhone(input)).toBe(want);
  });
});

describe("cleanPhone: numbers the shop cannot message are refused", () => {
  it.each([
    [""],
    ["   "],
    ["12345"],
    ["5876543210"], // Indian mobiles start 6 to 9
    ["1234567890"],
    ["0876543210"],
    ["98765432100"], // 11 digits without a 0 in front
    ["987654321"], // 9 digits
    ["98765abc10"],
    ["9876543210x"],
    ["call me"],
    ["+91 5876543210"],
    ["+91 98765"],
    ["+0 1234567"],
    ["+1234567"], // 7 digits: too short for E.164
    ["+1234567890123456"], // 16 digits: too long
    ["91 5876543210"],
    ["<script>9876543210"],
    ["9876543210;DROP TABLE orders"],
    ["٩٨٧٦٥٤٣٢١٠"], // Arabic digits
  ])("%s", (input) => {
    expect(cleanPhone(input)).toBeNull();
  });
});

describe("cleanPhone: numbers from abroad", () => {
  it.each([
    ["+1 415 555 0100", "14155550100"],
    ["+44 20 7946 0958", "442079460958"],
    ["+971 50 123 4567", "971501234567"],
    ["0065 9123 4567", "6591234567"],
    ["+61 412 345 678", "61412345678"],
    ["+94 77 123 4567", "94771234567"],
  ])("%s -> %s", (input, want) => {
    expect(cleanPhone(input)).toBe(want);
  });
});

describe("canMessage", () => {
  it.each([
    ["919876543210", true],
    ["14155550100", true],
    ["12", false], // far too short for any country
    ["91987654321", false],
    ["+919876543210", false], // saved numbers are digits only
    ["", false],
    ["abc", false],
  ])("%s -> %s", (phone, want) => {
    expect(canMessage(phone)).toBe(want);
  });
});

describe("rupees: Indian grouping, whole rupees", () => {
  it.each([
    [0, "₹0"],
    [1, "₹1"],
    [99, "₹99"],
    [999, "₹999"],
    [1000, "₹1,000"],
    [1299, "₹1,299"],
    [99999, "₹99,999"],
    [100000, "₹1,00,000"],
    [1234567, "₹12,34,567"],
    [10000000, "₹1,00,00,000"],
  ])("%d -> %s", (n, want) => {
    expect(rupees(n)).toBe(want);
  });

  it.each([[0, "Ask price"], [-1, "Ask price"], [1, "₹1"], [799, "₹799"]])("priceText(%d) -> %s", (n, want) => {
    expect(priceText(n)).toBe(want);
  });
});

describe("photoUrl", () => {
  const uuid = "6f1e2a3b-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
  it.each([
    [null, "thumb", null],
    ["", "thumb", null],
    [uuid, "thumb", `/img/${uuid}?s=thumb`],
    [uuid, "full", `/img/${uuid}?s=full`],
    ["/arrivals/01.webp", "thumb", "/arrivals/01.webp"],
    ["/arrivals/01.webp", "full", "/arrivals/01.webp"],
  ] as const)("%s (%s)", (id, size, want) => {
    expect(photoUrl(id, size)).toBe(want);
  });
});

describe("slugify (collection addresses)", () => {
  it.each([
    ["Kurtis", "kurtis"],
    ["Raw Silks", "raw-silks"],
    ["Co-ord Set", "co-ord-set"],
    ["  Festive   Wear  ", "festive-wear"],
    ["Kids' Wear!", "kids-wear"],
    ["Sarees & Dupattas", "sarees-dupattas"],
    // Accent marks stay (they must, for Tamil vowel signs), so "é" is kept as e + its mark. Reported, not changed:
    // changing it would move an existing collection's address on its next save.
    ["Café Linen", "café-linen".normalize("NFKD")],
    ["---", "collection"],
    ["", "collection"],
    ["2026 Drops", "2026-drops"],
  ])("%s -> %s", (name, want) => {
    expect(slugify(name)).toBe(want);
  });

  it("keeps Tamil letters (an address still exists)", () => {
    expect(slugify("புடவை")).not.toBe("collection");
  });
});

describe("sizeLabel and whatsappUrl", () => {
  it.each([["M", "size M"], ["XXL", "size XXL"], ["", "Free size"]])("sizeLabel(%s)", (s, want) => {
    expect(sizeLabel(s)).toBe(want);
  });

  it("encodes the whole message (new lines, ₹, &, #, emoji)", () => {
    const url = whatsappUrl("919876543210", "Hi & #1\nTotal: ₹1,299 ✨");
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(url).not.toMatch(/[\s#&]/);
    expect(decodeURIComponent(url.split("text=")[1]!)).toBe("Hi & #1\nTotal: ₹1,299 ✨");
  });

  it("has a label for every order status", () => {
    expect(Object.keys(STATUS_LABELS).sort()).toEqual(["cancelled", "confirmed", "done", "new", "sent"]);
  });
});
