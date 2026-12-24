"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type PickOption = { value: string; label: string };

/**
 * The shop's own dropdown: a button that opens a styled list (the browser's native list cannot be styled).
 * Works like a select for keyboards and screen readers (listbox pattern: arrows, Home/End, Enter, Escape, typing a
 * letter). With `name` it also sends its value in a form, through a hidden input.
 */
export function PickMenu({
  label, value: given, defaultValue = "", options, onChange, name, variant = "box", align = "start", disabled = false, className = "", emptyLabel, icon,
}: {
  /** What the menu picks, for screen readers ("Size"). */
  label: string;
  /** The picked value, when the parent keeps it; leave it out and give `defaultValue` to let the menu keep it. */
  value?: string;
  defaultValue?: string;
  options: PickOption[];
  onChange?: (value: string) => void;
  name?: string;
  /** "box": a bordered field; "plain": words with an arrow (the sort on the count line); "chip": a small pill. */
  variant?: "box" | "plain" | "chip";
  align?: "start" | "end";
  disabled?: boolean;
  className?: string;
  /** "chip": a small outlined pill (the filter row). With nothing picked ("" value) the button shows this instead. */
  emptyLabel?: string;
  /** Shown in the button in place of the words and arrow (an icon-only button; `label` names it). */
  icon?: ReactNode;
}) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const value = given ?? own;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const picked = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[picked];

  // A tap or click anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Opening moves focus into the list, on the picked option; it scrolls into view in a long list.
  useEffect(() => {
    if (open) list.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = (at = picked) => { setActive(at); setOpen(true); };
  const choose = (i: number) => {
    const o = options[i];
    setOpen(false);
    button.current?.focus();
    if (!o || o.value === value) return;
    if (given === undefined) setOwn(o.value);
    onChange?.(o.value);
  };

  const onButtonKey = (e: KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      show(e.key === "ArrowUp" ? Math.max(0, picked - 1) : picked);
    }
  };
  const onListKey = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((a) => Math.min(last, a + 1)),
      ArrowUp: () => setActive((a) => Math.max(0, a - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      " ": () => choose(active),
      Escape: () => { setOpen(false); button.current?.focus(); },
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key]!(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    // Typing letters jumps to the first option that starts with them.
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div ref={root} className={`pick pick-${variant}${open ? " is-open" : ""}${value !== "" && emptyLabel ? " is-set" : ""} ${className}`.trim()} data-align={align}>
      {name && <input type="hidden" name={name} value={value} />}
      <span id={`${id}-l`} className="sr-only">{label}</span>
      <button
        ref={button}
        type="button"
        className="pick-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-l ${id}-v`}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onButtonKey}
      >
        {icon}
        <span id={`${id}-v`} className={icon ? "sr-only" : "pick-value"}>{value === "" && emptyLabel ? emptyLabel : current?.label ?? ""}</span>
        {!icon && <svg className="pick-arrow" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" /></svg>}
      </button>
      {open && (
        <ul
          ref={list}
          className="pick-list"
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-l`}
          aria-activedescendant={`${id}-o${active}`}
          onKeyDown={onListKey}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={i === picked}
              className={`pick-opt${i === active ? " is-active" : ""}`}
              style={{ animationDelay: `${Math.min(i, 8) * 22}ms` }}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span>{o.label}</span>
              <svg className="pick-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
