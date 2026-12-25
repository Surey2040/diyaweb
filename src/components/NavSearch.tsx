"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useId, useRef, useState } from "react";
import { markMatch, searchSuggestions } from "@/lib/search";
import { forgetSearches, rememberSearch, useRecentSearches } from "./device-store";
import { useShopCatalog } from "./ShopFrame";

/**
 * Laptop search: a bar that drops down from the top of the screen. While typing, it suggests the shop's own words
 * (collections, varieties, fabrics, colours, dress names) with how many pieces each finds; Enter or a suggestion
 * opens the shop with those results. Before typing: the last searches and the collections, as chips.
 */
export function NavSearch({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const catalog = useShopCatalog();
  const recent = useRecentSearches();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const typed = useDeferredValue(query);
  const suggestions = searchSuggestions(catalog, typed, 8);
  const collections = [...new Set(catalog.map((s) => s.collectionName).filter((n): n is string => Boolean(n)))].slice(0, 8);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    input.current?.focus();
  }, []);

  const go = (text: string) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    rememberSearch(clean);
    dialog.current?.close();
    router.push(`/shop?q=${encodeURIComponent(clean)}`);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && suggestions.length) { e.preventDefault(); setActive((a) => (a + 1) % suggestions.length); }
    else if (e.key === "ArrowUp" && suggestions.length) { e.preventDefault(); setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(active >= 0 && suggestions[active] ? suggestions[active].text : query); }
  };

  const showing = typed.trim() !== "";
  return (
    <dialog
      ref={dialog}
      className="dsearch"
      aria-label="Search dresses"
      onClose={(e) => { e.stopPropagation(); onClose(); }}
      onCancel={(e) => e.stopPropagation()}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
    >
      <div className="dsearch-card">
        <form className="dsearch-box" role="search" onSubmit={(e) => { e.preventDefault(); go(query); }}>
          <svg viewBox="0 0 24 24" className="dsearch-icon" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(-1); }}
            onKeyDown={onKey}
            placeholder="Search kurtis, sarees, cotton, colours…"
            aria-label="Search dresses"
            role="combobox"
            aria-expanded={showing && suggestions.length > 0}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={60}
          />
          {query && (
            <button type="button" className="dsearch-clear" aria-label="Clear" onClick={() => { setQuery(""); input.current?.focus(); }}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          )}
          <button type="button" className="dsearch-close" onClick={() => dialog.current?.close()}>Close</button>
        </form>

        {showing ? (
          suggestions.length ? (
            <ul className="dsearch-list" id={listId} role="listbox" aria-label="Suggestions">
              {suggestions.map((s, i) => (
                <li
                  key={`${s.kind}-${s.text}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`dsearch-row${i === active ? " on" : ""}`}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => go(s.text)}
                >
                  <svg viewBox="0 0 24 24" className="dsearch-row-icon" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
                  <span className="dsearch-text">
                    {markMatch(s.text, typed).map((p, k) => (p.hit ? <b key={k}>{p.text}</b> : <span key={k}>{p.text}</span>))}
                  </span>
                  <span className="dsearch-kind">{s.kind}</span>
                  <span className="dsearch-count">{s.count} {s.count === 1 ? "piece" : "pieces"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dsearch-none">No match for &ldquo;{typed.trim()}&rdquo;. Press Enter to search all dresses, or try a colour or fabric.</p>
          )
        ) : (
          <div className="dsearch-start">
            {recent.length > 0 && (
              <section>
                <div className="dsearch-head">
                  <h3>Recent searches</h3>
                  <button type="button" className="dsearch-link" onClick={forgetSearches}>Clear</button>
                </div>
                <div className="dsearch-chips">
                  {recent.map((r) => (
                    <button key={r} type="button" className="dsearch-chip is-recent" onClick={() => go(r)}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></svg>{r}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {collections.length > 0 && (
              <section>
                <div className="dsearch-head"><h3>Popular</h3></div>
                <div className="dsearch-chips">
                  {collections.map((c) => <button key={c} type="button" className="dsearch-chip" onClick={() => go(c)}>{c}</button>)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
