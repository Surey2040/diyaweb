"use client";

import Link from "next/link";
import { ColCard } from "./CollectionBrowser";
import { useShopCatalog } from "./ShopFrame";

/**
 * The home page's shop grid: a still grid of dresses (the same cards as /shop), then "View all".
 * The dresses come from the layout's catalog, so the page sends only their ids.
 */
export function HomeShopGrid({ ids, total }: { ids: number[]; total: number }) {
  const catalog = useShopCatalog();
  const shown = ids.map((id) => catalog.find((s) => s.productId === id)).filter((s) => s !== undefined);
  if (!shown.length) return null;
  return (
    <>
      <div className="grid wide home-grid">{shown.map((item) => <ColCard key={item.key} item={item} />)}</div>
      <div className="home-grid-more">
        <Link className="btn" href="/shop">View all {total} dresses</Link>
      </div>
    </>
  );
}
