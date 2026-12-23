"use client";

import { useMemo, useState } from "react";
import { rupees } from "@/lib/format";
import { filterShop, NO_FILTER, priceSteps, shopQueryString, sizeOptions, SORTS, type ShopQuery, type ShopSort } from "@/lib/shop-filter";
import { ColCard } from "./CollectionBrowser";
import { PickMenu } from "./PickMenu";
import { useShopCatalog } from "./ShopFrame";

/**
 * Every dress, standing still in a grid, to compare and pick: collection, size, price and sort.
 * The dresses come from the layout's catalog; the server only sends the recommended order.
 */
export function ShopAll({ ranked, collections, initial }: {
  ranked: number[];
  /** Collections that have a dress, in the admin's order. */
  collections: { slug: string; name: string }[];
  initial: ShopQuery;
}) {
  const catalog = useShopCatalog();
  const [q, setQ] = useState<ShopQuery>(() => ({ ...initial, collection: collections.some((c) => c.slug === initial.collection) ? initial.collection : "" }));
  const inCollection = useMemo(() => (q.collection ? catalog.filter((i) => i.collection === q.collection) : catalog), [catalog, q.collection]);
  const sizes = useMemo(() => sizeOptions(inCollection), [inCollection]);
  const steps = useMemo(() => priceSteps(inCollection), [inCollection]);
  const shown = useMemo(() => filterShop(catalog, ranked, q), [catalog, ranked, q]);
  const filtered = q.collection || q.size || q.max;

  const change = (next: Partial<ShopQuery>) => {
    const merged = { ...q, ...next };
    setQ(merged);
    window.history.replaceState(null, "", `/shop${shopQueryString(merged)}`);
  };
  // A size or price that the newly picked collection does not have would show nothing: drop it.
  const pickCollection = (slug: string) => {
    const pool = slug ? catalog.filter((i) => i.collection === slug) : catalog;
    change({
      collection: slug,
      size: q.size && sizeOptions(pool).includes(q.size) ? q.size : "",
      max: q.max && priceSteps(pool).includes(q.max) ? q.max : 0,
    });
  };

  return (
    <>
      <div className="shop-chips" role="group" aria-label="Collections">
        {[{ slug: "", name: "All" }, ...collections].map((c) => (
          <button key={c.slug || "all"} type="button" className={`shop-chip${q.collection === c.slug ? " on" : ""}`} aria-pressed={q.collection === c.slug} onClick={() => pickCollection(c.slug)}>
            {c.name}
          </button>
        ))}
      </div>

      {/* The options name themselves ("Any size", "Size M"), so the labels are for screen readers only. */}
      <div className="shop-tools">
        <PickMenu
          label="Size"
          value={q.size}
          options={[{ value: "", label: "Any size" }, ...sizes.map((s) => ({ value: s, label: `Size ${s}` }))]}
          onChange={(v) => change({ size: v })}
        />
        <PickMenu
          label="Price"
          value={q.max ? String(q.max) : ""}
          options={[{ value: "", label: "Any price" }, ...steps.map((s) => ({ value: String(s), label: `Up to ${rupees(s)}` }))]}
          onChange={(v) => change({ max: Number(v) || 0 })}
        />
      </div>

      <div className="col-meta shop-meta">
        <span aria-live="polite">
          {shown.length} {shown.length === 1 ? "piece" : "pieces"}
          {filtered ? <> · <button type="button" className="shop-clear" onClick={() => change({ ...NO_FILTER, sort: q.sort })}>Clear filters</button></> : null}
        </span>
        <PickMenu
          label="Sort by"
          variant="plain"
          align="end"
          value={q.sort}
          options={Object.entries(SORTS).map(([value, label]) => ({ value, label }))}
          onChange={(v) => change({ sort: v as ShopSort })}
        />
      </div>
      {shown.length > 0 ? (
        <div className="grid wide">{shown.map((item) => <ColCard key={item.key} item={item} />)}</div>
      ) : (
        <div className="empty">
          <p>No dress matches all of these right now.</p>
          <button type="button" className="btn small" onClick={() => change({ ...NO_FILTER, sort: q.sort })}>Show all dresses</button>
        </div>
      )}
    </>
  );
}
