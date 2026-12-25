"use client";

import type { ArrivalSlide } from "./ArrivalsCarousel";
import { ColCard } from "./CollectionBrowser";
import { useViewed } from "./device-store";
import { useShopCatalog } from "./ShopFrame";

/**
 * The dresses looked at lately on this phone or browser, newest first, as one row that scrolls sideways. Only
 * dresses still in the shop and on sale show (the catalog holds no hidden or deleted ones). Nothing to show: nothing.
 */
export function RecentlyViewed({ exclude = [], title = "Recently viewed", max = 8, className = "" }: {
  exclude?: number[]; title?: string; max?: number; className?: string;
}) {
  const ids = useViewed();
  const catalog = useShopCatalog();
  const byId = new Map(catalog.flatMap((s) => (s.productId ? [[s.productId, s] as const] : [])));
  const items = ids
    .filter((id) => !exclude.includes(id))
    .map((id) => byId.get(id))
    .filter((s): s is ArrivalSlide => Boolean(s && !s.soldOut))
    .slice(0, max);
  if (!items.length) return null;
  return (
    <section className={`recent ${className}`} aria-label={title}>
      <h3 className="recent-title">{title}</h3>
      <div className="recent-row">
        {items.map((item) => <ColCard key={item.key} item={item} />)}
      </div>
    </section>
  );
}
