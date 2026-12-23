"use client";

import { useState } from "react";
import type { SizeStock } from "@/lib/stock";

const split = (text: string) => [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];

/**
 * The sizes a dress comes in, and either a count of pieces left per size (sold out and leaving the
 * shop then happen by themselves) or a tap on each size to mark it sold out by hand.
 */
export function SizeEditor({ sizes, soldOut, stock }: { sizes: string[]; soldOut: string[]; stock: SizeStock | null }) {
  const [text, setText] = useState(sizes.join(", "));
  const [out, setOut] = useState(soldOut);
  const [counting, setCounting] = useState(stock !== null);
  const [counts, setCounts] = useState<SizeStock>(stock ?? {});
  const list = split(text);
  const keys = list.length ? list : [""];
  const left = keys.reduce((sum, k) => sum + Math.max(0, counts[k] ?? 0), 0);

  return (
    <fieldset className="sizes-edit">
      <legend>Sizes and stock</legend>
      <label>Sizes it comes in
        <input name="sizes" placeholder="S, M, L, XL, XXL" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        <small>Put a comma between sizes. Leave it empty for sarees and free size.</small>
      </label>

      <label className="tick">
        <input type="checkbox" checked={counting} onChange={(e) => setCounting(e.target.checked)} />
        <span>Count pieces in stock
          <small>Each order takes its pieces off as soon as it is placed; a cancelled one puts them back. The last 2 of a size are asked for on WhatsApp. A size at 0 shows sold out, and when nothing is left the dress leaves the shop until you add more.</small>
        </span>
      </label>

      {counting ? (
        <div>
          <div className="stock-grid" role="group" aria-label="Pieces left per size">
            {keys.map((k) => (
              <label key={k || "one"} className={`stock-cell${(counts[k] ?? 0) <= 0 ? " empty" : ""}`}>
                <span>{k || "Pieces left"}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  value={Math.max(0, counts[k] ?? 0)}
                  onChange={(e) => setCounts({ ...counts, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                />
              </label>
            ))}
          </div>
          <p className="note">{left > 0 ? `${left} piece${left === 1 ? "" : "s"} left in all.` : "Nothing left: this dress is not shown in the shop."}</p>
          <input type="hidden" name="stock" value={JSON.stringify(Object.fromEntries(keys.map((k) => [k, Math.max(0, counts[k] ?? 0)])))} />
        </div>
      ) : list.length > 0 && (
        <div>
          <p className="note">Tap a size to mark it sold out. Tap again to bring it back.</p>
          <div className="size-chips" role="group" aria-label="Sold out sizes">
            {list.map((size) => {
              const isOut = out.includes(size);
              return (
                <button key={size} type="button" className={`size-chip${isOut ? " out" : ""}`} aria-pressed={isOut}
                  onClick={() => setOut(isOut ? out.filter((s) => s !== size) : [...out, size])}>
                  {size}<small>{isOut ? "Sold out" : "Available"}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {!counting && out.filter((s) => list.includes(s)).map((s) => <input key={s} type="hidden" name="soldOutSizes" value={s} />)}
    </fieldset>
  );
}
