"use client";

import { useState, useTransition, type Ref } from "react";
import { askStockAlert } from "@/app/actions";
import { useSavedDetails } from "./device-store";

/**
 * "Notify me when it is back", for a sold-out size or a dress sold out altogether. The shop sees the number in
 * admin (Back in stock) and lets the shopper know by hand once the piece is back; nothing is sent automatically.
 */
export function StockAlert({ productId, sizes, wholeDress, open, onOpen, sectionRef }: {
  productId: number;
  /** The sold-out sizes to pick from (empty for a whole dress or a free-size one). */
  sizes: string[];
  wholeDress: boolean;
  open: boolean;
  onOpen: () => void;
  sectionRef?: Ref<HTMLElement>;
}) {
  const saved = useSavedDetails();
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0]! : "");
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [sending, start] = useTransition();
  const pickSize = !wholeDress && sizes.length > 1;

  const send = () => {
    if (pickSize && !size) return setError("Pick the size you want.");
    const number = phone ?? saved.phone;
    start(async () => {
      try {
        const r = await askStockAlert({ productId, size: wholeDress ? "" : size, phone: number });
        if (!r.ok) return setError(r.error);
        setError("");
        setDone(wholeDress || !size ? "We will let you know when it is back." : `We will let you know when size ${size} is back.`);
      } catch {
        setError("No connection. Check your internet and try again.");
      }
    });
  };

  return (
    <section ref={sectionRef} className={`qv-sec notify${open ? " is-open" : ""}`} aria-label="Notify me when back">
      {done ? (
        <p className="notify-done" role="status">✓ {done}</p>
      ) : !open ? (
        <div className="notify-line">
          <span>{wholeDress ? "Sold out for now." : `Sold out in ${sizes.join(", ")}.`}</span>
          <button type="button" className="notify-link" onClick={onOpen}>Notify me when back</button>
        </div>
      ) : (
        <form className="notify-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <h3 className="qv-sec-title">Notify me when it is back</h3>
          {pickSize && (
            <div className="notify-sizes" role="group" aria-label="Sold-out size">
              {sizes.map((s) => (
                <button key={s} type="button" className={`notify-size${s === size ? " on" : ""}`} aria-pressed={s === size} onClick={() => { setSize(s); setError(""); }}>{s}</button>
              ))}
            </div>
          )}
          <div className="notify-row">
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={30}
              placeholder="Your WhatsApp number"
              aria-label="Your WhatsApp number"
              value={phone ?? saved.phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <button className="notify-send" disabled={sending}>{sending ? "Saving…" : "Notify me"}</button>
          </div>
          {error ? <p className="gentle-hint" role="status">{error}</p> : <small className="notify-help">Used only to tell you about this dress.</small>}
        </form>
      )}
    </section>
  );
}
