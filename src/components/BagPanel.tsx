"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitOrder } from "@/app/actions";
import { priceText, rupees } from "@/lib/format";
import { deliveryFor } from "@/lib/pricing";
import { cardFromSlide, availableSizesOf, coverOf, fewLeftFor, isFreeSize } from "@/lib/quick-view";
import { BAG_FULL, MAX_PIECES } from "@/lib/order-rules";
import { addToBag, changeLine, freeSizeCard, removeOrdered, toggleLike, useBag, useBuyNow, type BagLine } from "./bag-store";
import { HeartIcon, SparkleIcon } from "./icons";
import { rememberMyOrder } from "./my-orders";
import { Photo } from "./Photo";
import { useDeliveryRules, useQuickView, useShopCatalog, useShopWhatsapp } from "./ShopFrame";

const CHECKOUT = "diya-checkout";

/**
 * One random key per checkout of one bag. Sending again (say the reply was lost to a bad connection) sends the same
 * key, and the server answers with the order it already saved instead of making a second one. Kept for this tab
 * only, so a reload keeps it too; a changed bag gets a new key.
 */
function checkoutKey(bag: BagLine[]): string {
  const bagSig = JSON.stringify(bag.map((l) => [l.id, l.size, l.qty]));
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHECKOUT) ?? "null") as { bag: string; key: string } | null;
    if (saved?.bag === bagSig && saved.key) return saved.key;
  } catch { /* storage unavailable or spoiled: make a new key */ }
  const key = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  try { sessionStorage.setItem(CHECKOUT, JSON.stringify({ bag: bagSig, key })); } catch { /* private mode: key lives for this send only */ }
  return key;
}

/** After an order is saved: the next bag, even the very same dresses again, is a new checkout. */
function forgetCheckoutKey() {
  try { sessionStorage.removeItem(CHECKOUT); } catch { /* nothing kept */ }
}

export function BagPanel({ onClose }: { onClose: () => void }) {
  const { bag: savedBag, likes, cards: savedCards } = useBag();
  // "Buy now" checks out one dress on its own; the bag stays as it is.
  const buyNow = useBuyNow();
  const [step, setStep] = useState<"bag" | "details">("bag");
  // The lines as they were when the shopper pressed "Order these": the form shows, totals and sends exactly these,
  // even if another tab changes the bag meanwhile (what it adds stays in the bag for later).
  const [checkout, setCheckout] = useState<BagLine[] | null>(null);
  const bag = buyNow ? [buyNow.line] : step === "details" && checkout ? checkout : savedBag;
  const cards = buyNow ? { ...savedCards, [buyNow.card.id]: buyNow.card } : savedCards;
  const catalog = useShopCatalog();
  const rules = useDeliveryRules();
  const openQuickView = useQuickView();
  const [error, setError] = useState("");
  const [unsizedId, setUnsizedId] = useState<number | null>(null);
  const [pickingUpsell, setPickingUpsell] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ code: string; statusPath: string; whatsapp: string | null } | null>(null);
  const [sending, startSending] = useTransition();
  const whatsapp = useShopWhatsapp();

  // A Buy now goes straight to the name and phone; when it ends, the bag shows again.
  const [shownBuyNow, setShownBuyNow] = useState(buyNow);
  if (shownBuyNow !== buyNow) {
    setShownBuyNow(buyNow);
    setStep(buyNow ? "details" : "bag");
    setError("");
    setPlaced(null);
  }

  if (placed) {
    return (
      <div className="bag-done" role="status">
        <span className="bag-done-icon" aria-hidden="true"><SparkleIcon /></span>
        <span className="bag-done-label">Order saved</span>
        <p className="bag-done-code">{placed.code}</p>
        <p className="bag-done-text">
          {placed.whatsapp
            ? "Your pieces are kept for you. Send it on WhatsApp so we can confirm it and plan delivery."
            : "Your pieces are kept for you. We will call you shortly to confirm it."}
        </p>
        {placed.whatsapp && (
          <a className="bag-cta" href={placed.whatsapp} target="_blank" rel="noopener">
            Send on WhatsApp <span aria-hidden="true">↗</span>
          </a>
        )}
        {/* Its own private page (status, pieces, total); the WhatsApp message carries the same link. */}
        <a className="bag-done-status" href={placed.statusPath} target="_blank" rel="noopener">See your order status</a>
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
        <p>Tap any dress you like to start building your look.</p>
        <Link className="bag-cta" href="/shop" onClick={onClose}>
          Shop all dresses <span aria-hidden="true">↗</span>
        </Link>
      </div>
    );
  }

  // One checked list for what is shown, totalled and sent. A line with no dress details (never expected, but
  // possible with an old saved bag) is shown as unavailable, never charged and never sent.
  const lines = bag.flatMap((line) => {
    const card = cards[line.id];
    return card ? [{ line, card }] : [];
  });
  const missing = bag.filter((line) => !cards[line.id]);
  const count = lines.reduce((sum, { line }) => sum + line.qty, 0);
  const fullyPriced = lines.every(({ card }) => card.price > 0);
  const subtotal = lines.reduce((sum, { line, card }) => sum + card.price * line.qty, 0);
  const DELIVERY_FEE = rules.deliveryFee;
  const FREE_SHIP = rules.freeDeliveryFrom;
  // The "add more for free delivery" bar only makes sense when there is a fee and a free-delivery total.
  const showShipBar = fullyPriced && DELIVERY_FEE > 0 && FREE_SHIP > 0;
  const remaining = showShipBar ? Math.max(0, FREE_SHIP - subtotal) : 0;
  const shipPct = showShipBar ? Math.min(100, Math.round((subtotal / FREE_SHIP) * 100)) : 100;
  const deliveryFee = deliveryFor(subtotal, fullyPriced, rules);
  const grandTotal = subtotal + deliveryFee;

  const preferredBagSize = [...lines].reverse().find(({ line }) => Boolean(line.size))?.line.size ?? "";

  // Dresses in the shopper's size that would unlock free delivery.
  const upsells = showShipBar && remaining > 0
    ? catalog
        .filter((item) => {
          const id = item.productId;
          const p = item.price ?? 0;
          return id !== undefined && p > 0 && p < FREE_SHIP && !item.soldOut && !bag.some((b) => b.id === id);
        })
        .sort((a, b) => {
          if (preferredBagSize) {
            // A free-size dress fits too.
            const fits = (i: typeof a) => isFreeSize(i.sizes) || availableSizesOf(i.sizes, i.soldOutSizes).includes(preferredBagSize);
            const aHas = fits(a) ? 0 : 1;
            const bHas = fits(b) ? 0 : 1;
            if (aHas !== bHas) return aHas - bHas;
          }
          return (a.price ?? 999) - (b.price ?? 999);
        })
        .slice(0, 4)
    : [];

  function goToDetails() {
    if (missing.length) return setError("Remove the dress that is no longer available to go on.");
    if (!lines.length) return;
    // A bag saved before the limit (or filled in two tabs at once) can hold more than one order may: say so here.
    if (count > MAX_PIECES) return setError(BAG_FULL);
    const sold = lines.find(({ card }) => !card.inStock);
    const unsized = lines.find(({ line, card }) => card.sizes.length > 0 && !card.sizes.includes(line.size));
    // The last few pieces of a size are asked for on WhatsApp, not ordered from the bag.
    const few = whatsapp ? lines.find(({ line, card }) => fewLeftFor(card, line.size) > 0) : undefined;
    if (sold) return setError(`${sold.card.name} is sold out. Remove it to go on.`);
    if (few) {
      const n = fewLeftFor(few.card, few.line.size);
      return setError(`Only ${n} left of ${few.card.name}${few.line.size ? `, size ${few.line.size}` : ""}. Remove it and ask us on WhatsApp, we will keep it for you.`);
    }
    if (unsized) {
      setError("");
      setUnsizedId(unsized.card.id);
      return;
    }
    setError("");
    setUnsizedId(null);
    setCheckout(lines.map(({ line }) => line));
    setStep("details");
  }

  function send(form: FormData) {
    startSending(async () => {
      try {
        // Exactly the lines shown and totalled above.
        const items = lines.map(({ line }) => line);
        const result = await submitOrder({
          name: form.get("name"), phone: form.get("phone"), address: form.get("address"), note: form.get("note"), items,
          requestKey: checkoutKey(items),
        });
        if (!result.ok) return setError(result.error);
        setPlaced(result);
        rememberMyOrder(result);
        forgetCheckoutKey();
        // Only what was ordered leaves the bag (a Buy now leaves it alone); a dress added in another tab stays.
        if (!buyNow) removeOrdered(items);
      } catch {
        setError("No connection. Check your internet and try again.");
      }
    });
  }

  // A Buy now is always the form: its one dress is never edited in the bag view (that would change the real bag).
  if (step === "details" || buyNow) {
    return (
      <form className="bag-form" onSubmit={(e) => { e.preventDefault(); send(new FormData(e.currentTarget)); }}>
        {/* What is being ordered, with delivery and total: the same lines the order will hold. */}
        <div className="bag-summary">
          {lines.map(({ line, card }) => (
            <div className="bag-summary-row" key={`${line.id}-${line.size}`}>
              <span>{card.name}{line.size ? ` · ${line.size}` : freeSizeCard(card) ? " · Free size" : ""}{line.qty > 1 ? ` × ${line.qty}` : ""}</span>
              <span>{card.price > 0 ? rupees(card.price * line.qty) : priceText(card.price)}</span>
            </div>
          ))}
          {fullyPriced && (
            <>
              <div className="bag-summary-row">
                <span>Delivery</span>
                <span className={deliveryFee === 0 ? "bag-free" : undefined}>{deliveryFee === 0 ? "FREE" : rupees(deliveryFee)}</span>
              </div>
              <div className="bag-summary-row is-total">
                <span>Total payable</span>
                <strong>{rupees(grandTotal)}</strong>
              </div>
            </>
          )}
        </div>
        <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Priya S" /></label>
        <label>
          Phone number (WhatsApp)
          <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} placeholder="98765 43210" aria-describedby="bag-phone-help" />
          <small id="bag-phone-help" className="bag-field-help">10 digit mobile · outside India, start with + and country code</small>
        </label>
        <details className="bag-more">
          <summary>+ Add delivery address or gift note (optional)</summary>
          <div className="bag-more-fields">
            <label>Delivery address<textarea name="address" autoComplete="street-address" rows={3} maxLength={400} placeholder="Flat, street, city, pincode" /></label>
            <label>Gift or fit note<textarea name="note" rows={2} maxLength={400} placeholder="Gift note or fit request" /></label>
          </div>
        </details>
        {error && <p className="gentle-hint" role="status">{error}</p>}
        <button className="bag-cta" disabled={sending}>{sending ? "Saving your order…" : "Confirm & send on WhatsApp ↗"}</button>
        <p className="bag-note">
          No payment now · We save your order and confirm stock on WhatsApp
          {rules.paymentMethods && <><br />Pay by {rules.paymentMethods} after we confirm</>}
        </p>
        {buyNow ? (
          <button type="button" className="bag-back" onClick={onClose}>Cancel</button>
        ) : (
          <button type="button" className="bag-back" onClick={() => { setError(""); setStep("bag"); }}>← Back to bag</button>
        )}
      </form>
    );
  }

  return (
    <div className="bag-wrap">
      {showShipBar && (
        <div className={`bag-ship${remaining === 0 ? " unlocked" : ""}`}>
          <div className="bag-ship-top">
            {remaining === 0 ? (
              <span><strong>Free delivery</strong> unlocked · {rupees(DELIVERY_FEE)} saved!</span>
            ) : (
              <span>Add <strong>{rupees(remaining)}</strong> more for free delivery (saves {rupees(DELIVERY_FEE)})</span>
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
            <b>Saves {rupees(DELIVERY_FEE)}</b>
          </div>
          <div className="bag-upsell-row">
            {upsells.map((item) => {
              const uCard = cardFromSlide(item);
              const avail = availableSizesOf(item.sizes, item.soldOutSizes);
              const matchedSize = preferredBagSize && avail.includes(preferredBagSize) ? preferredBagSize : "";
              const isPicking = pickingUpsell === item.key;
              const free = isFreeSize(item.sizes);
              const cover = coverOf(item);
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
                    {free ? (
                      // One size for everybody: added straight away, no size asked.
                      <div className="bag-upsell-actions">
                        <button type="button" className="bag-upsell-add" onClick={() => addToBag(uCard)}>+ Add</button>
                        <small className="bag-free-size">Free size</small>
                      </div>
                    ) : isPicking ? (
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
                {freeSizeCard(card) && <small className="bag-free-size">Free size</small>}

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
                      disabled={count >= MAX_PIECES}
                      onClick={() => changeLine(line, { qty: line.qty + 1 })}
                    >+</button>
                  </div>

                  <div className="bag-card-links">
                    <button
                      type="button"
                      className="bag-save"
                      aria-label={`Move ${card.name} to likes`}
                      onClick={() => {
                        // Likes full: the dress stays in the bag (a message says why).
                        if (!isLiked && !toggleLike(card)) return;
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
        {missing.map((line) => (
          <article className="bag-card is-gone" key={`gone-${line.id}-${line.size}`}>
            <div className="bag-card-body">
              <div className="bag-card-head">
                <strong>A dress that is no longer available</strong>
                <span className="bag-price">Not charged</span>
              </div>
              <div className="bag-controls">
                <button type="button" className="bag-remove" onClick={() => changeLine(line, null)}>Remove</button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {lines.length > 0 && fullyPriced && (
        <div className="bag-bill">
          <div className="bag-bill-row">
            <span>Bag total ({count} {count === 1 ? "item" : "items"})</span>
            <span>{rupees(subtotal)}</span>
          </div>
          <div className="bag-bill-row">
            <span>Delivery</span>
            <span className={deliveryFee === 0 ? "bag-free" : undefined}>{deliveryFee === 0 ? "FREE" : rupees(deliveryFee)}</span>
          </div>
          <div className="bag-bill-total">
            <span>Total payable</span>
            <strong>{rupees(grandTotal)}</strong>
          </div>
        </div>
      )}

      {error && <p className="gentle-hint" role="status">{error}</p>}

      <div className="bag-foot">
        {lines.length > 0 && (
          <button type="button" className="bag-cta" onClick={goToDetails}>
            {fullyPriced ? `Order these · ${rupees(grandTotal)}` : "Order these"} <span aria-hidden="true">↗</span>
          </button>
        )}
        <p className="bag-note">
          No payment now · We confirm stock on WhatsApp first
          {rules.paymentMethods && <><br />Pay by {rules.paymentMethods} after we confirm</>}
        </p>
      </div>
    </div>
  );
}
