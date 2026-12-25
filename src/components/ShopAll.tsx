"use client";

import { useMemo, useState } from "react";
import { rupees } from "@/lib/format";
import { coverOf } from "@/lib/quick-view";
import { filterShop, NO_FILTER, priceSteps, shopQueryString, sizeOptions, SORTS, type ShopQuery, type ShopSort } from "@/lib/shop-filter";
import { ColCard } from "./CollectionBrowser";
import { FilterSidebar } from "./FilterSidebar";
import { FilterIcon } from "./icons";
import { PageBar } from "./PageBar";
import { PickMenu } from "./PickMenu";
import { useShopCatalog } from "./ShopFrame";

/**
 * Every dress, standing still in a grid, to compare and pick: the collections as round chips, then a row of small
 * filters (sort, category, size, price). The dresses come from the layout's catalog; the server sends the order.
 */
export function ShopAll({ ranked, collections, initial }: {
  ranked: number[];
  /** Collections that have a dress, in the admin's order, with the photo set in admin for their chip. */
  collections: { slug: string; name: string; photo: string | null }[];
  initial: ShopQuery;
}) {
  const catalog = useShopCatalog();
  const [q, setQ] = useState<ShopQuery>(() => ({ ...initial, collection: collections.some((c) => c.slug === initial.collection) ? initial.collection : "" }));
  const inCollection = useMemo(() => (q.collection ? catalog.filter((i) => i.collection === q.collection) : catalog), [catalog, q.collection]);
  const sizes = useMemo(() => sizeOptions(inCollection), [inCollection]);
  const steps = useMemo(() => priceSteps(inCollection), [inCollection]);
  const shown = useMemo(() => filterShop(catalog, ranked, q), [catalog, ranked, q]);
  const filtered = q.collection || q.size || q.max || q.q;
  // A chip without an admin photo shows its first dress.
  const firstOf = (slug: string) => { const s = slug ? catalog.find((i) => i.collection === slug) : catalog[0]; return s ? coverOf(s) : null; };
  const chips = [{ slug: "", name: "All", photo: firstOf("") }, ...collections.map((c) => ({ ...c, photo: c.photo ?? firstOf(c.slug) }))];
  const picked = collections.find((c) => c.slug === q.collection);
  const categoryOptions = [{ value: "", label: "All categories" }, ...collections.map((c) => ({ value: c.slug, label: c.name }))];
  const sizeChoices = [{ value: "", label: "Any size" }, ...sizes.map((s) => ({ value: s, label: `Size ${s}` }))];
  const priceChoices = [{ value: "", label: "Any price" }, ...steps.map((s) => ({ value: String(s), label: `Up to ${rupees(s)}` }))];
  const clear = () => change({ ...NO_FILTER, sort: q.sort });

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
      <PageBar title={q.q ? `“${q.q}”` : picked?.name ?? "All dresses"} count={shown.length} back="/" />

      <div className="shop-layout">
      <FilterSidebar
        canClear={Boolean(filtered)}
        onClear={clear}
        groups={[
          { title: "Category", value: q.collection, options: categoryOptions, onChange: pickCollection },
          { title: "Size", value: q.size, options: sizeChoices, onChange: (v) => change({ size: v }), boxes: true },
          { title: "Price", value: q.max ? String(q.max) : "", options: priceChoices, onChange: (v) => change({ max: Number(v) || 0 }) },
        ]}
      />
      <div className="shop-main">
      <div className="ajio-strip shop-circles" role="group" aria-label="Collections">
        {chips.map((c) => {
          const on = q.collection === c.slug;
          return (
            <button key={c.slug || "all"} type="button" className={`ajio-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => pickCollection(c.slug)}>
              <span className="ajio-circle">{c.photo && <img src={c.photo} alt="" loading="eager" decoding="async" />}</span>
              <span className="ajio-label">{c.name}</span>
            </button>
          );
        })}
      </div>

      {/* A row of small filters; each names itself until something is picked. Laptops keep only the sort here. */}
      <div className="filter-row">
        <PickMenu
          label="Sort by"
          variant="chip"
          className="filter-sort"
          icon={<><FilterIcon /><span className="filter-sort-word">{SORTS[q.sort]}</span></>}
          value={q.sort}
          options={Object.entries(SORTS).map(([value, label]) => ({ value, label }))}
          onChange={(v) => change({ sort: v as ShopSort })}
        />
        <PickMenu
          label="Category"
          variant="chip"
          className="filter-chip-m"
          emptyLabel="Category"
          value={q.collection}
          options={categoryOptions}
          onChange={pickCollection}
        />
        <PickMenu
          label="Size"
          variant="chip"
          className="filter-chip-m"
          emptyLabel="Size & Fit"
          value={q.size}
          options={sizeChoices}
          onChange={(v) => change({ size: v })}
        />
        <PickMenu
          label="Price"
          variant="chip"
          className="filter-chip-m"
          emptyLabel="Price"
          align="end"
          value={q.max ? String(q.max) : ""}
          options={priceChoices}
          onChange={(v) => change({ max: Number(v) || 0 })}
        />
      </div>

      {/* A typed search, from the search bar: what it looked for, with a cross to see everything again. */}
      {q.q && (
        <p className="shop-search-line">
          Results for <b>&ldquo;{q.q}&rdquo;</b>
          <button type="button" className="shop-search-x" aria-label={`Clear the search for ${q.q}`} onClick={() => change({ q: "" })}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </button>
        </p>
      )}

      <div className="col-meta shop-meta">
        <span aria-live="polite">
          {shown.length} {shown.length === 1 ? "piece" : "pieces"}
          {filtered ? <> · <button type="button" className="shop-clear" onClick={clear}>Clear filters</button></> : null}
        </span>
      </div>
      {shown.length > 0 ? (
        <div className="grid wide">{shown.map((item) => <ColCard key={item.key} item={item} />)}</div>
      ) : (
        <div className="empty">
          <p>{q.q ? <>Nothing matches &ldquo;{q.q}&rdquo; yet. Try a colour, fabric or collection.</> : "No dress matches all of these right now."}</p>
          <button type="button" className="btn small" onClick={clear}>Show all dresses</button>
        </div>
      )}
      </div>
      </div>
    </>
  );
}
