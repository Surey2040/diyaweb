import type { Metadata } from "next";

const LOCAL = "http://localhost:3000";

/**
 * A site address as an origin ("https://diyacloset.in"), or null when it is not a full http(s) address.
 * "diyacloset.in" alone (no https://) or a typo would make every `new URL(path, SITE)` throw and break pages.
 */
export function siteOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

function pickSite(): string {
  const set = process.env.SITE_URL;
  const site = siteOrigin(set);
  if (site) return site;
  if (set?.trim()) console.error(`SITE_URL "${set}" is not a full address like https://diyacloset.in. Links use a fallback until it is fixed.`);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return siteOrigin(vercel ? `https://${vercel}` : undefined) ?? LOCAL;
}

/**
 * The shop's public address, for link previews, the sitemap and links sent on WhatsApp. Set SITE_URL where it is
 * hosted. Always a valid origin: a wrong SITE_URL is reported in the server log and a fallback is used instead.
 */
export const SITE = pickSite();

export const SHOP_NAME = "Diya Closet";

/** The link-preview picture when a page has no photo of its own (made from the landing wall and model). */
export const DEFAULT_OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: SHOP_NAME };

/**
 * Open Graph fields every page shares. A page that sets `openGraph` replaces the layout's whole object
 * (Next merges metadata one level deep), so pages spread this in instead of leaning on the layout.
 */
export const ogBase = { siteName: SHOP_NAME, locale: "en_IN", type: "website" } satisfies NonNullable<Metadata["openGraph"]>;

/** A link-preview picture made from a stored photo: 1200x630 JPEG (see src/lib/og-image.ts). */
export const ogPhoto = (imageId: string, alt: string) => ({ url: `/img/${imageId}?s=og`, width: 1200, height: 630, alt });

/** Search-engine and link-preview text: one line, at most `max` characters, cut at a word. */
export function shortText(text: string, max = 160) {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** The shop's email, shown under Contact us in the footer. */
export const SHOP_EMAIL = "diyaclosetoffical@gmail.com";
