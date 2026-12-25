"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "./icons";

export type BagPickOption = { value: string; label: string; disabled?: boolean };

/**
 * The bag's size pick, done in place: the "Size: M" pill unfolds a row of little hang tags (the kind tied to a
 * dress in the shop) under the line. A tap on a tag keeps it and folds the row away; sold-out sizes are faded and
 * crossed out. Esc, a tap elsewhere or the pill again fold it without a change. No sheet, no popup.
 * When the bag needs a size before ordering (wanted), the tags stay open and orange.
 */
export function SizeTags({ value, options, onChange, wanted = false }: {
  value: string;
  options: BagPickOption[];
  onChange: (value: string) => void;
  wanted?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const shown = open || wanted;
  const pill = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    row.current?.querySelector<HTMLElement>(".btag.on, .btag:not(:disabled)")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!row.current?.contains(t) && !pill.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const fold = () => { setOpen(false); pill.current?.focus(); };
  const pick = (v: string) => {
    if (v !== value) onChange(v);
    fold();
  };

  return (
    <>
      <button
        ref={pill}
        type="button"
        className={`bagp-pick bsize-pill${wanted ? " is-wanted" : ""}${shown ? " is-open" : ""}`}
        aria-expanded={shown}
        onClick={() => (open ? fold() : setOpen(true))}
      >
        <span>Size: {value || "Pick"}</span>
        <ChevronDownIcon />
      </button>
      {shown && (
        <div
          ref={row}
          className={`btag-row${wanted ? " is-wanted" : ""}`}
          role="radiogroup"
          aria-label="Size"
          onKeyDown={(e) => {
            // The bag page is a dialog: Esc folds the tags only, it does not close the bag.
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fold(); }
          }}
        >
          <span className="btag-hint">{wanted ? "Pick a size to order" : "Pick a size"}</span>
          <div className="btag-list">
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={o.value === value}
                disabled={o.disabled}
                className={`btag${o.value === value ? " on" : ""}`}
                aria-label={o.disabled ? `${o.label}, sold out` : o.label}
                onClick={() => pick(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** The bag's quantity: − 2 + right on the line, from 1 up to max (taking a piece out is the line's ✕). */
export function QtyStepper({ value, max, onChange }: { value: number; max: number; onChange: (qty: number) => void }) {
  return (
    <div className="bqty" role="group" aria-label="Quantity">
      <span className="bqty-label" aria-hidden="true">Qty</span>
      <button type="button" className="bqty-btn" aria-label="One less" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9" /></svg>
      </button>
      <output className="bqty-num" aria-live="polite" aria-label={`Quantity ${value}`}>{value}</output>
      <button type="button" className="bqty-btn" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9M8 3.5v9" /></svg>
      </button>
    </div>
  );
}
