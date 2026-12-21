"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitOrder } from "@/app/actions";
import { priceText, rupees } from "@/lib/format";
import { changeLine, emptyBag, MAX_QTY, useBag } from "./bag-store";
import { Photo } from "./Photo";
import { SizePicker } from "./SizePicker";

export function BagPanel({ onClose }: { onClose: () => void }) {
  const { bag, cards } = useBag();
  const [step, setStep] = useState<"bag" | "details">("bag");
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ code: string; whatsapp: string | null } | null>(null);
  const [sending, startSending] = useTransition();

  if (placed) {
    return (
      <div role="status">
        <p className="order-code">{placed.code}</p>
        <p className="empty">
          {placed.whatsapp
            ? "Your order is saved. Send it on WhatsApp so we can confirm the price and stock."
            : "Your order is saved. We will call you to confirm the price and stock."}
        </p>
        {placed.whatsapp && <a className="btn full" href={placed.whatsapp} target="_blank" rel="noopener">Send on WhatsApp</a>}
      </div>
    );
  }

  if (!bag.length) {
    return (
      <>
        <p className="empty">Nothing here yet. Tap the plus on any dress to add it.</p>
        <Link className="btn full" href="/#arrivals" onClick={onClose}>See new arrivals</Link>
      </>
    );
  }

  const lines = bag.flatMap((line) => {
    const card = cards[line.id];
    return card ? [{ line, card }] : [];
  });
  const fullyPriced = lines.every(({ card }) => card.price > 0);
  const total = lines.reduce((sum, { line, card }) => sum + card.price * line.qty, 0);
  const totalRow = fullyPriced && <div className="total"><span>Total</span><span>{rupees(total)}</span></div>;

  function goToDetails() {
    const sold = lines.find(({ card }) => !card.inStock);
    const unsized = lines.find(({ line, card }) => card.sizes.length > 0 && !card.sizes.includes(line.size));
    if (sold) return setError(`${sold.card.name} is sold out. Remove it to go on.`);
    if (unsized) return setError(`Pick a size for ${unsized.card.name}.`);
    setError("");
    setStep("details");
  }

  function send(form: FormData) {
    startSending(async () => {
      try {
        const result = await submitOrder({
          name: form.get("name"), phone: form.get("phone"), address: form.get("address"), note: form.get("note"), items: bag,
        });
        if (!result.ok) return setError(result.error);
        setPlaced(result);
        emptyBag();
      } catch {
        setError("No connection. Check your internet and try again.");
      }
    });
  }

  if (step === "details") {
    return (
      <form className="form" onSubmit={(e) => { e.preventDefault(); send(new FormData(e.currentTarget)); }}>
        {totalRow}
        <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
        <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} /></label>
        <label>Delivery address (optional)<textarea name="address" autoComplete="street-address" rows={3} maxLength={400} /></label>
        <label>Anything else? (optional)<textarea name="note" rows={2} maxLength={400} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn full" disabled={sending}>{sending ? "Saving your order…" : "Place order"}</button>
        <button type="button" className="plain" onClick={() => { setError(""); setStep("bag"); }}>Back to bag</button>
      </form>
    );
  }

  return (
    <>
      {lines.map(({ line, card }) => (
        <div className="line" key={`${line.id}-${line.size}`}>
          <Photo id={card.photo} />
          <div className="line-main">
            <div className="line-top"><span>{card.name}</span><span>{card.inStock ? priceText(card.price) : "Sold out"}</span></div>
            {card.sizes.length > 0 && <SizePicker sizes={card.sizes} value={line.size} onPick={(size) => { setError(""); changeLine(line, { size }); }} />}
            <div className="row">
              <button type="button" className="icon-btn outline" aria-label={`One less ${card.name}`} onClick={() => changeLine(line, line.qty > 1 ? { qty: line.qty - 1 } : null)}>−</button>
              <output className="qty">{line.qty}</output>
              <button type="button" className="icon-btn outline" aria-label={`One more ${card.name}`} disabled={line.qty >= MAX_QTY} onClick={() => changeLine(line, { qty: line.qty + 1 })}>+</button>
              <button type="button" className="plain" aria-label={`Remove ${card.name} from bag`} onClick={() => changeLine(line, null)}>Remove</button>
            </div>
          </div>
        </div>
      ))}
      {totalRow || <div className="gap" />}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn full" onClick={goToDetails}>Order these</button>
      <p className="note">No payment now. We confirm price and stock with you first.</p>
    </>
  );
}
