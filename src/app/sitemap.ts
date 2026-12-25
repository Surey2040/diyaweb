import type { MetadataRoute } from "next";
import { dressPath } from "@/lib/dress-url";
import { getCollections, getShopProducts } from "@/lib/queries";
import { SITE } from "@/lib/site";

// Read from the database on every request, like the shop pages: a dress added in admin is listed at once.
export const dynamic = "force-dynamic";

/** /sitemap.xml: the home page, every collection and every dress the shop shows (hidden ones never). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [groups, dresses] = await Promise.all([getCollections(), getShopProducts()]);
  const at = (path: string) => new URL(path, SITE).href;
  return [
    { url: at("/"), changeFrequency: "daily", priority: 1 },
    { url: at("/shop"), changeFrequency: "daily", priority: 0.9 },
    { url: at("/collections"), changeFrequency: "weekly", priority: 0.8 },
    { url: at("/help"), changeFrequency: "monthly", priority: 0.4 },
    ...["/contact", "/returns", "/terms", "/privacy"].map((p) => ({ url: at(p), changeFrequency: "monthly" as const, priority: 0.3 })),
    ...groups.map((c) => ({ url: at(`/collections/${encodeURIComponent(c.slug)}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    // No lastModified: dresses keep no "last edited" time, and the date added would be wrong after an edit.
    ...dresses.map((p) => ({ url: at(dressPath(p.id, p.name)), changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
