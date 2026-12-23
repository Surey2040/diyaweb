import { SHOP_NAME } from "./site";

type DressFacts = {
  id: number;
  name: string;
  description: string;
  collection: string | null;
  /** Today's price in rupees; 0 when the price is asked on WhatsApp. */
  price: number;
  inStock: boolean;
  /** The last day of a running offer (YYYY-MM-DD), if any. */
  offerEnds: string | null;
  /** Absolute photo addresses. */
  images: string[];
  /** The dress page's absolute address. */
  url: string;
};

/**
 * Google's Product + Offer data for a dress page, so search can show the price and stock.
 * A dress with no price set has no offer: a made-up one would be wrong.
 */
export function dressJsonLd(d: DressFacts) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: d.name,
    sku: String(d.id),
    url: d.url,
    ...(d.images.length ? { image: d.images } : {}),
    ...(d.description ? { description: d.description } : {}),
    ...(d.collection ? { category: d.collection } : {}),
    brand: { "@type": "Brand", name: SHOP_NAME },
    ...(d.price > 0
      ? {
          offers: {
            "@type": "Offer",
            url: d.url,
            price: d.price,
            priceCurrency: "INR",
            availability: d.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            ...(d.offerEnds ? { priceValidUntil: d.offerEnds } : {}),
            seller: { "@type": "Organization", name: SHOP_NAME },
          },
        }
      : {}),
  };
}

/** Google's breadcrumb trail (Home › Collection › Dress), from absolute addresses. */
export const breadcrumbJsonLd = (crumbs: { name: string; url: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
});

/**
 * JSON for a `<script type="application/ld+json">`. `<` is escaped so text typed in admin
 * (a name with "</script>" in it) can never close the tag.
 */
export const jsonLdScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
