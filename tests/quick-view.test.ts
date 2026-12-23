import { describe, expect, it } from "vitest";
import type { ArrivalSlide } from "@/components/ArrivalsCarousel";
import { availableSizesOf, cardFromSlide, DEFAULT_SIZES, isFreeSize, isPlainClick, KURTI_CHART, sizeChartFor } from "@/lib/quick-view";

const slide = (over: Partial<ArrivalSlide>): ArrivalSlide =>
  ({ key: "t", title: "Dress", image: null, description: "", badge: "", fit: "cover", bg: "#fff", href: "/", productId: 1, ...over }) as ArrivalSlide;

describe("sizes", () => {
  it("never makes up sizes for a free-size dress; gives the shared defaults only when no sizes were given", () => {
    expect(availableSizesOf([])).toEqual([]);
    expect(isFreeSize([])).toBe(true);
    expect(isFreeSize(undefined)).toBe(false);
    expect(cardFromSlide(slide({ sizes: [] })).sizes).toEqual([]);
    expect(availableSizesOf(undefined, ["S"])).toEqual(DEFAULT_SIZES.filter((s) => s !== "S"));
  });

  it("offers the bag every default size the quick view shows, XXL included", () => {
    expect(cardFromSlide(slide({})).sizes).toEqual(DEFAULT_SIZES);
    expect(DEFAULT_SIZES).toContain("XXL");
  });
});

describe("size chart", () => {
  it("shows the kurti chart for a kurti only", () => {
    expect(sizeChartFor(slide({ title: "Peacock Cotton Tunic", sizes: ["S", "M", "L"] }))).toBe(KURTI_CHART);
    expect(sizeChartFor(slide({ title: "Teal Embroidered", collection: "cotton", subcategories: ["short-kurthi"], sizes: ["M"] }))).toBe(KURTI_CHART);
    expect(sizeChartFor(slide({ title: "Blue", collection: "kurtis", sizes: ["S", "XXL"] }))).toBe(KURTI_CHART);
  });

  it("shows no chart for a saree, a gown or kids' wear, nor for a kurti in sizes the chart does not have", () => {
    expect(sizeChartFor(slide({ title: "Butta saree", collection: "sarees", sizes: [] }))).toBeNull();
    expect(sizeChartFor(slide({ title: "Party gown", collection: "gowns", sizes: ["S", "M"] }))).toBeNull();
    expect(sizeChartFor(slide({ title: "Kids frock", collection: "kids", sizes: ["2-3Y", "4-5Y"] }))).toBeNull();
    expect(sizeChartFor(slide({ title: "Kids kurti", collection: "kids", sizes: ["2-3Y"] }))).toBeNull();
    // "Topaz" is not "top".
    expect(sizeChartFor(slide({ title: "Topaz gown", sizes: ["M"] }))).toBeNull();
  });
});

const click = (over: Partial<Parameters<typeof isPlainClick>[0]> = {}) =>
  ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over });

describe("dress card links", () => {
  it("take over only a plain left click or tap; every other click stays a normal link", () => {
    expect(isPlainClick(click())).toBe(true);
    for (const other of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { button: 2 }]) {
      expect(isPlainClick(click(other))).toBe(false);
    }
  });
});
