import { describe, expect, it } from "vitest";
import { dressIdFrom, dressPath, nameSlug } from "@/lib/dress-url";

describe("dress addresses", () => {
  it("makes words from the name", () => {
    expect(nameSlug("Maroon Paisley Kurti!")).toBe("maroon-paisley-kurti");
    expect(nameSlug("  Café  Crêpe  ")).toBe("cafe-crepe");
    expect(nameSlug("பட்டு புடவை")).toBe("");
    expect(nameSlug("a".repeat(80)).length).toBe(60);
  });

  it("puts the number at the end, or alone when there are no words", () => {
    expect(dressPath(12, "Maroon Paisley Kurti")).toBe("/dress/maroon-paisley-kurti-12");
    expect(dressPath(7, "பட்டு புடவை")).toBe("/dress/7");
  });

  it("reads the number back from new and old addresses", () => {
    expect(dressIdFrom("maroon-paisley-kurti-12")).toBe(12);
    expect(dressIdFrom("12")).toBe(12);
    expect(dressIdFrom("old-name-12")).toBe(12);
    expect(dressIdFrom("kurti")).toBeNull();
    expect(dressIdFrom("0")).toBeNull();
    expect(dressIdFrom("99999999999")).toBeNull();
    expect(dressIdFrom("%E0%AE%95-12")).toBeNull();
    expect(dressIdFrom("12abc")).toBeNull();
  });
});
