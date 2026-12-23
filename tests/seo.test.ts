import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { makeOgImage, OG_HEIGHT, OG_WIDTH } from "@/lib/og-image";
import { shortText, siteOrigin } from "@/lib/site";

describe("SITE_URL", () => {
  it("takes a full http(s) address and keeps only its origin", () => {
    expect(siteOrigin("https://diyacloset.in")).toBe("https://diyacloset.in");
    expect(siteOrigin(" https://diyacloset.in/shop/ ")).toBe("https://diyacloset.in");
    expect(siteOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("refuses an address that would break links, so a fallback is used", () => {
    for (const bad of [undefined, "", "diyacloset.in", "https//diyacloset.in", "ftp://diyacloset.in", "not a url"]) {
      expect(siteOrigin(bad), String(bad)).toBeNull();
    }
  });
});
import { dressJsonLd, jsonLdScript } from "@/lib/structured-data";

const dress = {
  id: 7,
  name: "Peacock Daily Cotton Tunic",
  description: "Soft cotton, hand block print.",
  collection: "Kurtis",
  price: 699,
  inStock: true,
  offerEnds: "2026-12-31",
  images: ["https://shop.example/img/a?s=full"],
  url: "https://shop.example/dress/7",
};

describe("dress structured data", () => {
  it("gives Google the price in rupees, stock and offer end", () => {
    const ld = dressJsonLd(dress);
    expect(ld["@type"]).toBe("Product");
    expect(ld.offers).toMatchObject({
      "@type": "Offer", price: 699, priceCurrency: "INR",
      availability: "https://schema.org/InStock", priceValidUntil: "2026-12-31", url: dress.url,
    });
    expect(ld.image).toEqual(dress.images);
  });

  it("marks a sold out dress and leaves out an offer with no price", () => {
    expect(dressJsonLd({ ...dress, inStock: false }).offers?.availability).toBe("https://schema.org/OutOfStock");
    const noPrice = dressJsonLd({ ...dress, price: 0, offerEnds: null });
    expect(noPrice).not.toHaveProperty("offers");
  });

  it("cannot close its script tag from text typed in admin", () => {
    const out = jsonLdScript(dressJsonLd({ ...dress, name: "</script><script>alert(1)</script>" }));
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("shortText", () => {
  it("keeps short text and cuts long text at a word", () => {
    expect(shortText("  a  b\n c ")).toBe("a b c");
    const long = shortText("word ".repeat(60), 50);
    expect(long.length).toBeLessThanOrEqual(50);
    expect(long.endsWith("word…")).toBe(true);
  });
});

describe("link-preview picture", () => {
  it("is a 1200x630 JPEG that keeps the whole tall photo", async () => {
    const tall = await sharp({ create: { width: 600, height: 900, channels: 3, background: "#7a3fa0" } }).webp().toBuffer();
    const og = await makeOgImage(tall);
    const meta = await sharp(og).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", OG_WIDTH, OG_HEIGHT]);
  });
});
