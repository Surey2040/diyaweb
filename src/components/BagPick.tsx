"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "./icons";

export type BagPickOption = { value: string; label: string; disabled?: boolean };

/**
 * The bag's Size and Qty pills. A tap opens the shop's own picker (the browser's list cannot be styled): a sheet
 * from the bottom on phones, a small card in the middle on laptops, with the choices as boxes (sizes) or rounds
 * (quantity), sold-out sizes crossed out, and Done to keep the choice. Esc, the back of the sheet or ✕ change nothing.
 */
export function BagPick({ title, label, value, options, onChange, round = false, wanted = false }: {
  /** The sheet's heading ("Select Size"). */
  title: string;
  /** The pill's words ("Size: M"). */
  label: string;
  value: string;
  options: BagPickOption[];
  onChange: (value: string) => void;
  /** Round choices (quantity) instead of boxes (sizes). */
  round?: boolean;
  /** Shown in orange: the bag asks for this pick (a size not picked yet). */
  wanted?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>(".bpick-opt.on, .bpick-opt:not(:disabled)")?.focus();
    }
  }, [open]);

  const show = () => { setDraft(value); setOpen(true); };
  const close = () => { dialog.current?.close(); };
  const done = () => {
    if (draft && draft !== value) onChange(draft);
    close();
  };

  return (
    <>
      <button ref={pill} type="button" className={`bagp-pick${wanted ? " is-wanted" : ""}`} aria-haspopup="dialog" onClick={show}>
        <span>{label}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="bpick"
          aria-label={title}
          // React passes a dialog's close and cancel on to the dialog around it (the bag page): stop them here.
          onClose={(e) => { e.stopPropagation(); setOpen(false); pill.current?.focus(); }}
          onCancel={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}
        >
          <div className="bpick-card">
            <span className="bpick-grip" aria-hidden="true" />
            <div className="bpick-head">
              <h3>{title}</h3>
              <button type="button" className="bpick-x" aria-label="Close" onClick={close}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
              </button>
            </div>
            <div className={`bpick-opts${round ? " is-round" : ""}`} role="radiogroup" aria-label={title}>
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={o.value === draft}
                  disabled={o.disabled}
                  className={`bpick-opt${o.value === draft ? " on" : ""}`}
                  aria-label={o.disabled ? `${o.label}, sold out` : o.label}
                  onClick={() => setDraft(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <button type="button" className="bpick-done" disabled={!draft} onClick={done}>Done</button>
          </div>
        </dialog>
      )}
    </>
  );
}
