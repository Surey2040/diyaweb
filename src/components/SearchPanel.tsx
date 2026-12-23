"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { rupees } from "@/lib/format";
import { coverOf } from "@/lib/quick-view";
import { useQuickView, useShopCatalog } from "./ShopFrame";

/** Finds a dress by name, collection, fabric or tag; tapping one opens its details popup. */
export function SearchPanel() {
  const catalog = useShopCatalog();
  const openQuickView = useQuickView();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // The panel focuses its close button as it opens; move straight on to the search box.
  useEffect(() => {
    const t = setTimeout(() => input.current?.focus(), 80);
    return () => clearTimeout(t);
  }, []);
  const q = useDeferredValue(query.trim().toLowerCase());

  const words = q.split(/\s+/).filter(Boolean);
  const found = words.length
    ? catalog.filter((s) => {
        const text = [s.title, s.collectionName, s.fabric, s.description, ...(s.tags ?? [])].join(" ").toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : catalog.slice(0, 6);

  return (
    <div className="search">
      <label className="search-box">
        <span className="sr-only">Search dresses</span>
        <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Kurti, saree, cotton…"
          enterKeyHint="search"
        />
      </label>

      <p className="search-head">{words.length ? `${found.length} ${found.length === 1 ? "piece" : "pieces"}` : "New in"}</p>

      {found.length === 0 ? (
        <p className="empty">Nothing matches “{query.trim()}”. Try a colour, fabric or collection.</p>
      ) : (
        <ul className="search-list">
          {found.slice(0, 40).map((s) => (
            <li key={s.key}>
              <button type="button" className="search-item" onClick={() => openQuickView(s)}>
                {coverOf(s) ? <img src={coverOf(s)!} alt="" loading="lazy" decoding="async" /> : <span className="photo-blank" />}
                <span className="search-text">
                  <strong>{s.title}</strong>
                  {s.collectionName && <small>{s.collectionName}</small>}
                </span>
                <span className="search-price">{s.soldOut ? "Sold out" : (s.price ?? 0) > 0 ? rupees(s.price ?? 0) : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
