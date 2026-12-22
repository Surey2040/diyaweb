"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitOrder } from "@/app/actions";
import { ALL_SHOWCASE_ITEMS } from "@/lib/collection-catalog";
import { priceText, rupees, whatsappUrl } from "@/lib/format";
import { cardFromSlide, availableSizesOf } from "@/lib/quick-view";
import { addToBag, changeLine, emptyBag, MAX_QTY, toggleLike, useBag } from "./bag-store";
import { HeartIcon, SparkleIcon } from "./icons";
import { Photo } from "./Photo";
import { useQuickView, useShopWhatsapp } from "./ShopFrame";

const FREE_SHIP = 999;

export function BagPanel({ onClose }: { onClose: () => void }) {
  const { bag, likes, cards } = useBag();
  const whatsapp = useShopWhatsapp();
  const openQuickView = useQuickView();
  const [step, setStep] = useState<"bag" | "details">("bag");
  const [error, setError] = useState("");
  const [unsizedId, setUnsizedId] = useState<number | null>(null);
  const [pickingUpsell, setPickingUpsell] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ code: string; whatsapp: string | null } | null>(null);
  const [sending, startSending] = useTransition();

  if (placed) {
    return (
      <div className="bag-done" role="status">
        <span className="bag-done-icon" aria-hidden="true"><SparkleIcon /></span>
        <span className="bag-done-label">Order saved</span>
        <p className="bag-done-code">{placed.code}</p>
        <p className="bag-done-text">
          {placed.whatsapp
            ? "Send it on WhatsApp so we can confirm price and stock right away."
            : "We will call you shortly to confirm price and stock."}
        </p>
        {placed.whatsapp && (
          <a className="bag-cta" href={placed.whatsapp} target="_blank" rel="noopener">
            Send on WhatsApp <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    );
  }

  if (!bag.length) {
    return (
      <div className="bag-empty">
        <div className="bag-empty-halo" aria-hidden="true">
          <img src="/bag-icon.webp" alt="" width={72} height={90} />
        </div>
        <h3>Your bag is waiting.</h3>
        <p>Tap any kurti in New Arrivals or the catalogue to start building your look.</p>
        <Link className="bag-cta" href="/#arrivals" onClick={onClose}>
          Explore new arrivals <span aria-hidden="true">↗</span>
        </Link>
      </div>
    );
  }

  const lines = bag.flatMap((line) => {
    const card = cards[line.id];
    return card ? [{ line, card }] : [];
  });
  const count = lines.reduce((sum, { line }) => sum + line.qty, 0);
  const fullyPriced = lines.every(({ card }) => card.price > 0);
  const subtotal = lines.reduce((sum, { line, card }) => sum + card.price * line.qty, 0);
  const remaining = Math.max(0, FREE_SHIP - subtotal);
  const shipPct = Math.min(100, Math.round((subtotal / FREE_SHIP) * 100));
  const deliveryFee = fullyPriced && subtotal > 0 && remaining > 0 ? 60 : 0;
  const grandTotal = subtotal + deliveryFee;

  const preferredBagSize = [...lines].reverse().find(({ line }) => Boolean(line.size))?.line.size ?? "";

  // Affordable kurtis/tops from showcase catalog matching customer's bag size to unlock free shipping
  const upsells = fullyPriced && remaining > 0
    ? ALL_SHOWCASE_ITEMS
        .filter((item) => {
          const id = item.productId;
          const p = item.price ?? 0;
          return id !== undefined && p > 0 && p <= 949 && !bag.some((b) => b.id === id);
        })
        .sort((a, b) => {
          if (preferredBagSize) {
            const aHas = availableSizesOf(a.sizes, a.soldOutSizes).includes(preferredBagSize) ? 0 : 1;
            const bHas = availableSizesOf(b.sizes, b.soldOutSizes).includes(preferredBagSize) ? 0 : 1;
            if (aHas !== bHas) return aHas - bHas;
          }
          return (a.price ?? 999) - (b.price ?? 999);
        })
        .slice(0, 4)
    : [];

  function goToDetails() {
    const sold = lines.find(({ card }) => !card.inStock);
    const unsized = lines.find(({ line, card }) => card.sizes.length > 0 && !card.sizes.includes(line.size));
    if (sold) return setError(`${sold.card.name} is sold out. Remove it to go on.`);
    if (unsized) {
      setError("");
      setUnsizedId(unsized.card.id);
      return;
    }
    setError("");
    setUnsizedId(null);
    setStep("details");
  }

  function showcaseFallbackOrder(form: FormData) {
    if (!whatsapp || !bag.every((i) => i.id < 0)) return null;
    const rawPhone = String(form.get("phone") ?? "").replace(/\D/g, "");
    const name = String(form.get("name") ?? "").trim();
    if (name.length < 2 || rawPhone.length < 10) return null;
    const code = `DC-W${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const address = String(form.get("address") ?? "").trim();
    const note = String(form.get("note") ?? "").trim();
    const msg = [
      `Hi Diya Closet! My order number is ${code}.`,
      "",
      ...lines.map(({ line, card }) => `- ${card.name}${line.size ? `, size ${line.size}` : ""} x ${line.qty}${card.price > 0 ? ` (${rupees(card.price * line.qty)})` : ""}`),
      ...(fullyPriced ? [`Total: ${rupees(grandTotal)}`] : []),
      "",
      `Name: ${name}`,
      ...(address ? [`Address: ${address}`] : []),
      ...(note ? [`Note: ${note}`] : []),
    ].join("\n");
    return { code, whatsapp: whatsappUrl(whatsapp, msg) };
  }

  function send(form: FormData) {
    startSending(async () => {
      try {
        const result = await submitOrder({
          name: form.get("name"), phone: form.get("phone"), address: form.get("address"), note: form.get("note"), items: bag,
        });
        if (!result.ok) {
          const isServerErr = result.error.includes("Something went wrong");
          const fallback = isServerErr ? showcaseFallbackOrder(form) : null;
          if (fallback) {
            setPlaced(fallback);
            emptyBag();
            return;
          }
          return setError(result.error);
        }
        setPlaced(result);
        emptyBag();
      } catch {
        const fallback = showcaseFallbackOrder(form);
        if (fallback) {
          setPlaced(fallback);
          emptyBag();
          return;
        }
        setError("No connection. Check your internet and try again.");
      }
    });
  }

  if (step === "details") {
    return (
      <form className="bag-form" onSubmit={(e) => { e.preventDefault(); send(new FormData(e.currentTarget)); }}>
        {fullyPriced && (
          <div className="bag-summary-mini">
            <span>{count} {count === 1 ? "item" : "items"} · Total payable</span>
            <strong>{rupees(grandTotal)}</strong>
          </div>
        )}
        <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Priya S" /></label>
        <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} placeholder="98765 43210" /></label>
        <details className="bag-more">
          <summary>+ Add delivery address or gift note (optional)</summary>
          <div className="bag-more-fields">
            <label>Delivery address<textarea name="address" autoComplete="street-address" rows={3} maxLength={400} placeholder="Flat, street, city, pincode" /></label>
            <label>Gift or fit note<textarea name="note" rows={2} maxLength={400} placeholder="Gift note or fit request" /></label>
          </div>
        </details>
        {error && <p className="gentle-hint" role="status">{error}</p>}
        <button className="bag-cta" disabled={sending}>{sending ? "Saving your order…" : "Confirm & send on WhatsApp ↗"}</button>
        <button type="button" className="bag-back" onClick={() => { setError(""); setStep("bag"); }}>← Back to bag</button>
      </form>
    );
  }

  return (
    <div className="bag-wrap">
      {fullyPriced && (
        <div className={`bag-ship${remaining === 0 ? " unlocked" : ""}`}>
          <div className="bag-ship-top">
            {remaining === 0 ? (
              <span><strong>Free delivery</strong> unlocked · ₹60 saved!</span>
            ) : (
              <span>Add <strong>{rupees(remaining)}</strong> more for free delivery (saves ₹60)</span>
            )}
            <small>{shipPct}%</small>
          </div>
          <div className="bag-ship-bar" aria-hidden="true">
            <b style={{ width: `${shipPct}%` }} />
          </div>
        </div>
      )}

      {upsells.length > 0 && (
        <div className="bag-upsell" aria-label="Pair to unlock free shipping">
          <div className="bag-upsell-head">
            <span>Pair &amp; unlock free shipping</span>
            <b>Saves ₹60</b>
          </div>
          <div className="bag-upsell-row">
            {upsells.map((item) => {
              const uCard = cardFromSlide(item);
              const avail = availableSizesOf(item.sizes, item.soldOutSizes);
              const matchedSize = preferredBagSize && avail.includes(preferredBagSize) ? preferredBagSize : "";
              const isPicking = pickingUpsell === item.key;
              const cover = item.views?.[0]?.src ?? item.image;
              return (
                <div className="bag-upsell-card" key={item.key}>
                  <button
                    type="button"
                    className="bag-upsell-thumb"
                    aria-label={`View ${item.title}`}
                    onClick={() => openQuickView(item)}
                  >
                    <Photo id={cover} alt={item.title} />
                  </button>
                  <div className="bag-upsell-info">
                    <button type="button" className="bag-upsell-title" onClick={() => openQuickView(item)}>
                      {item.title}
                    </button>
                    <span className="bag-upsell-price">
                      <b>{rupees(item.price ?? 0)}</b>
                      {item.mrp && item.mrp > (item.price ?? 0) && <s>{rupees(item.mrp)}</s>}
                    </span>
                    {isPicking ? (
                      <div className="bag-upsell-sizes" role="group" aria-label={`Choose size for ${item.title}`}>
                        {avail.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            className={sz === preferredBagSize ? "on" : undefined}
                            onClick={() => {
                              addToBag(uCard, sz);
                              setPickingUpsell(null);
                            }}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    ) : matchedSize ? (
                      <div className="bag-upsell-actions">
                        <button
                          type="button"
                          className="bag-upsell-add"
                          onClick={() => addToBag(uCard, matchedSize)}
                        >
                          + Add {matchedSize}
                        </button>
                        <button
                          type="button"
                          className="bag-upsell-alt"
                          aria-label={`Pick another size for ${item.title}`}
                          onClick={() => setPickingUpsell(item.key)}
                        >
                          Size ▾
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="bag-upsell-add"
                        onClick={() => setPickingUpsell(item.key)}
                      >
                        Choose size
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bag-list">
        {lines.map(({ line, card }) => {
          const isLiked = likes.includes(card.id);
          const needsPick = unsizedId === card.id && card.sizes.length > 0 && !card.sizes.includes(line.size);
          return (
            <article className={`bag-card${needsPick ? " needs-size" : ""}`} key={`${line.id}-${line.size}`}>
              <div className="bag-thumb">
                <Photo id={card.photo} alt={card.name} />
              </div>

              <div className="bag-card-body">
                <div className="bag-card-head">
                  <strong>{card.name}</strong>
                  <span className="bag-price">{card.inStock ? (card.price > 0 ? rupees(card.price * line.qty) : priceText(card.price)) : "Sold out"}</span>
                </div>

                {card.sizes.length > 0 && (
                  <div className="bag-sizes" role="group" aria-label={`Size for ${card.name}`}>
                    {card.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={sz === line.size ? "on" : undefined}
                        aria-pressed={sz === line.size}
                        onClick={() => {
                          setError("");
                          setUnsizedId(null);
                          changeLine(line, { size: sz });
                        }}
                      >
                        {sz}
                      </button>
                    ))}
                    {needsPick && <small className="bag-size-nudge">Pick a size ✨</small>}
                  </div>
                )}

                <div className="bag-controls">
                  <div className="bag-stepper" role="group" aria-label={`Quantity for ${card.name}`}>
                    <button
                      type="button"
                      aria-label={`One less ${card.name}`}
                      onClick={() => changeLine(line, line.qty > 1 ? { qty: line.qty - 1 } : null)}
                    >−</button>
                    <output>{line.qty}</output>
                    <button
                      type="button"
                      aria-label={`One more ${card.name}`}
                      disabled={line.qty >= MAX_QTY}
                      onClick={() => changeLine(line, { qty: line.qty + 1 })}
                    >+</button>
                  </div>

                  <div className="bag-card-links">
                    <button
                      type="button"
                      className="bag-save"
                      aria-label={`Move ${card.name} to likes`}
                      onClick={() => {
                        if (!isLiked) toggleLike(card);
                        changeLine(line, null);
                      }}
                    >
                      <HeartIcon />
                    </button>
                    <button
                      type="button"
                      className="bag-remove"
                      aria-label={`Remove ${card.name} from bag`}
                      onClick={() => changeLine(line, null)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {fullyPriced && (
        <div className="bag-bill">
          <div className="bag-bill-row">
            <span>Bag total ({count} {count === 1 ? "item" : "items"})</span>
            <span>{rupees(subtotal)}</span>
          </div>
          <div className="bag-bill-row">
            <span>Delivery</span>
            <span className={remaining === 0 ? "bag-free" : undefined}>{remaining === 0 ? "FREE" : rupees(deliveryFee)}</span>
          </div>
          <div className="bag-bill-total">
            <span>Total payable</span>
            <strong>{rupees(grandTotal)}</strong>
          </div>
        </div>
      )}

      {error && <p className="gentle-hint" role="status">{error}</p>}

      <div className="bag-foot">
        <button type="button" className="bag-cta" onClick={goToDetails}>
          {fullyPriced ? `Order these · ${rupees(grandTotal)}` : "Order these"} <span aria-hidden="true">↗</span>
        </button>
        <p className="bag-note">No payment now · We confirm stock on WhatsApp first</p>
      </div>
    </div>
  );
}
