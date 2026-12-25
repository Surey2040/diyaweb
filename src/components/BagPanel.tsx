"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { submitOrder } from "@/app/actions";
import { priceText, rupees } from "@/lib/format";
import { deliveryFor } from "@/lib/pricing";
import { discountPercent, fewLeftFor } from "@/lib/quick-view";
import { BAG_FULL, MAX_PIECES } from "@/lib/order-rules";
import { changeLine, freeSizeCard, removeOrdered, toggleLike, useBag, useBuyNow, type BagLine } from "./bag-store";
import { ArrowLeftIcon, ChevronDownIcon, CrossIcon, HeartIcon, SparkleIcon, TrashIcon, TruckIcon } from "./icons";
import { forgetDetails, saveDetails, useSavedDetails } from "./device-store";
import { hasDetails } from "@/lib/device-memory";
import { rememberMyOrder } from "./my-orders";
import { RecentlyViewed } from "./RecentlyViewed";
import { Photo } from "./Photo";
import { useDeliveryRules, useOpenPanel, useShopCatalog, useShopWhatsapp } from "./ShopFrame";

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

const lineKey = (l: BagLine) => `${l.id}-${l.size}`;

/** The bag page's own top bar: back on the left, then a title or the Items / Price Details tabs. */
function BagHead({ back, label, children }: { back: () => void; label: string; children: ReactNode }) {
  return (
    <div className="bagp-head">
      <button type="button" className="bagp-back" aria-label={label} onClick={back}><ArrowLeftIcon /></button>
      {children}
    </div>
  );
}

/**
 * The bag, as a page of its own (it covers the whole screen, on phones and laptops): a bar with Items and Price
 * Details, one row to tick or untick every dress (with Move to likes and Remove for the ticked ones), a card per
 * dress (size and quantity to change, price with the old price and the saving), the bill, and Place Order for the
 * ticked dresses only. Then the name and phone, then the saved order.
 */
export function BagPanel({ onClose }: { onClose: () => void }) {
  const { bag: savedBag, likes, cards: savedCards } = useBag();
  // "Buy now" checks out one dress on its own; the bag stays as it is.
  const buyNow = useBuyNow();
  const [step, setStep] = useState<"bag" | "details">("bag");
  // The lines as they were when the shopper pressed Place Order: the form shows, totals and sends exactly these,
  // even if another tab changes the bag meanwhile (what it adds stays in the bag for later).
  const [checkout, setCheckout] = useState<BagLine[] | null>(null);
  const inForm = step === "details" || Boolean(buyNow);
  const bag = buyNow ? [buyNow.line] : step === "details" && checkout ? checkout : savedBag;
  const cards = buyNow ? { ...savedCards, [buyNow.card.id]: buyNow.card } : savedCards;
  const catalog = useShopCatalog();
  const rules = useDeliveryRules();
  const openPanel = useOpenPanel();
  const [error, setError] = useState("");
  const [unsizedId, setUnsizedId] = useState<number | null>(null);
  // Dresses the shopper unticked (by id and size): everything else in stock is ordered. A new line starts ticked.
  const [unticked, setUnticked] = useState<string[]>([]);
  const [tab, setTab] = useState<"items" | "price">("items");
  const priceRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<{ code: string; statusPath: string; whatsapp: string | null } | null>(null);
  const [sending, startSending] = useTransition();
  const whatsapp = useShopWhatsapp();
  const details = useSavedDetails();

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
      <div className="bagp">
        <BagHead back={onClose} label="Close"><strong className="bagp-title">Order saved</strong></BagHead>
        <div className="bagp-body bagp-narrow">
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
        </div>
      </div>
    );
  }

  if (!bag.length) {
    return (
      <div className="bagp">
        <BagHead back={onClose} label="Close bag"><strong className="bagp-title">Bag</strong></BagHead>
        <div className="bagp-body bagp-narrow">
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
          <RecentlyViewed title="You looked at these" className="bagp-recent" max={6} />
        </div>
      </div>
    );
  }

  // One checked list for what is shown. A line with no dress details (never expected, but possible with an old
  // saved bag) is shown as unavailable, never charged and never sent.
  const lines = bag.flatMap((line) => {
    const card = cards[line.id];
    return card ? [{ line, card }] : [];
  });
  const missing = bag.filter((line) => !cards[line.id]);
  // What is totalled and sent: in the form, every line (they were picked already); in the bag, the ticked ones.
  const pickable = lines.filter(({ card }) => card.inStock);
  const chosen = inForm ? lines : pickable.filter(({ line }) => !unticked.includes(lineKey(line)));
  const allTicked = pickable.length > 0 && chosen.length === pickable.length;
  const count = chosen.reduce((sum, { line }) => sum + line.qty, 0);
  const bagPieces = savedBag.reduce((sum, l) => sum + l.qty, 0);
  const fullyPriced = chosen.length > 0 && chosen.every(({ card }) => card.price > 0);
  const subtotal = chosen.reduce((sum, { line, card }) => sum + card.price * line.qty, 0);
  // The shop's own crossed-out prices, from today's catalog.
  const slideOf = (id: number) => catalog.find((s) => s.productId === id);
  const mrpOf = (id: number, price: number) => {
    const mrp = slideOf(id)?.mrp ?? 0;
    return mrp > price ? mrp : price;
  };
  const totalMrp = chosen.reduce((sum, { line, card }) => sum + mrpOf(card.id, card.price) * line.qty, 0);
  const DELIVERY_FEE = rules.deliveryFee;
  const FREE_SHIP = rules.freeDeliveryFrom;
  const showShipBar = fullyPriced && DELIVERY_FEE > 0 && FREE_SHIP > 0;
  const remaining = showShipBar ? Math.max(0, FREE_SHIP - subtotal) : 0;
  const deliveryFee = deliveryFor(subtotal, fullyPriced, rules);
  const grandTotal = subtotal + deliveryFee;

  function placeOrder() {
    if (!chosen.length) return setError("Tick the dresses you want to order.");
    // A bag saved before the limit (or filled in two tabs at once) can hold more than one order may: say so here.
    if (count > MAX_PIECES) return setError(BAG_FULL);
    const unsized = chosen.find(({ line, card }) => card.sizes.length > 0 && !card.sizes.includes(line.size));
    // The last few pieces of a size are asked for on WhatsApp, not ordered from the bag.
    const few = whatsapp ? chosen.find(({ line, card }) => fewLeftFor(card, line.size) > 0) : undefined;
    if (few) {
      const n = fewLeftFor(few.card, few.line.size);
      return setError(`Only ${n} left of ${few.card.name}${few.line.size ? `, size ${few.line.size}` : ""}. Untick it and ask us on WhatsApp, we will keep it for you.`);
    }
    if (unsized) {
      setError(`Pick a size for ${unsized.card.name}.`);
      setUnsizedId(unsized.card.id);
      return;
    }
    setError("");
    setUnsizedId(null);
    setCheckout(chosen.map(({ line }) => line));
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
        // Kept on this phone for the next order only when the shopper left "Remember" ticked.
        if (form.get("remember")) saveDetails({ name: String(form.get("name") ?? ""), phone: String(form.get("phone") ?? ""), address: String(form.get("address") ?? "") });
        else forgetDetails();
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
  if (inForm) {
    const back = buyNow ? onClose : () => { setError(""); setStep("bag"); };
    return (
      <div className="bagp">
        <BagHead back={back} label={buyNow ? "Cancel" : "Back to bag"}><strong className="bagp-title">{buyNow ? "Buy now" : "Your details"}</strong></BagHead>
        <div className="bagp-body bagp-narrow">
          <form className="bag-form" onSubmit={(e) => { e.preventDefault(); send(new FormData(e.currentTarget)); }}>
            {/* What is being ordered, with delivery and total: the same lines the order will hold. */}
            <div className="bag-summary">
              {lines.map(({ line, card }) => (
                <div className="bag-summary-row" key={lineKey(line)}>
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
            {hasDetails(details) && <p className="bag-saved-note">Filled in from your last order on this phone. Change anything you need.</p>}
            <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Priya S" defaultValue={details.name} /></label>
            <label>
              Phone number (WhatsApp)
              <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} placeholder="98765 43210" aria-describedby="bag-phone-help" defaultValue={details.phone} />
              <small id="bag-phone-help" className="bag-field-help">10 digit mobile · outside India, start with + and country code</small>
            </label>
            <details className="bag-more" open={Boolean(details.address) || undefined}>
              <summary>+ Add delivery address or gift note (optional)</summary>
              <div className="bag-more-fields">
                <label>Delivery address<textarea name="address" autoComplete="street-address" rows={3} maxLength={400} placeholder="Flat, street, city, pincode" defaultValue={details.address} /></label>
                <label>Gift or fit note<textarea name="note" rows={2} maxLength={400} placeholder="Gift note or fit request" /></label>
              </div>
            </details>
            <label className="bag-remember">
              <input type="checkbox" name="remember" defaultChecked />
              <span>Remember my name, phone and address on this phone for next time</span>
            </label>
            {error && <p className="gentle-hint" role="status">{error}</p>}
            <button className="bag-cta" disabled={sending}>{sending ? "Saving your order…" : "Confirm & send on WhatsApp ↗"}</button>
            <p className="bag-note">
              No payment now · We save your order and confirm stock on WhatsApp
              {rules.paymentMethods && <><br />Pay by {rules.paymentMethods} after we confirm</>}
            </p>
          </form>
        </div>
      </div>
    );
  }

  const toggleAll = () => setUnticked(allTicked ? pickable.map(({ line }) => lineKey(line)) : []);
  const tick = (line: BagLine, on: boolean) => {
    const key = lineKey(line);
    setError("");
    setUnticked((old) => (on ? old.filter((k) => k !== key) : [...old, key]));
  };
  const moveToLikes = () => {
    for (const { line, card } of chosen) {
      // Likes full: that dress stays in the bag (a message says why).
      if (!likes.includes(card.id) && !toggleLike(card)) return;
      changeLine(line, null);
    }
  };
  const removeChosen = () => {
    if (!chosen.length) return;
    if (!window.confirm(`Remove ${chosen.length === 1 ? "this dress" : `these ${chosen.length} dresses`} from your bag?`)) return;
    removeOrdered(chosen.map(({ line }) => line));
  };
  const showTab = (to: "items" | "price") => {
    setTab(to);
    // The page scrolls inside the dialog: move that box so the part sits just under the top bar.
    const part = to === "price" ? priceRef.current : topRef.current;
    const box = part?.closest(".panel-surface");
    if (!part || !box) return;
    const top = to === "items" ? 0 : box.scrollTop + part.getBoundingClientRect().top - box.getBoundingClientRect().top - 68;
    box.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <div className="bagp">
      <BagHead back={onClose} label="Close bag">
        <div className="bagp-tabs" role="group" aria-label="Bag sections">
          <button type="button" className={tab === "items" ? "on" : undefined} aria-pressed={tab === "items"} onClick={() => showTab("items")}>Items</button>
          <button type="button" className={tab === "price" ? "on" : undefined} aria-pressed={tab === "price"} onClick={() => showTab("price")}>Price Details</button>
        </div>
        <button type="button" className="bagp-icon bagp-likes" aria-label={`Open likes, ${likes.length} saved`} onClick={() => openPanel("likes")}>
          <HeartIcon />{likes.length > 0 && <b>{likes.length}</b>}
        </button>
      </BagHead>

      <div className="bagp-body bagp-grid">
        <div className="bagp-main" ref={topRef}>
          <div className="bagp-select">
            <label className="bagp-all">
              <input type="checkbox" checked={allTicked} disabled={!pickable.length} onChange={toggleAll} />
              <span><strong>{chosen.length}/{lines.length} Items Selected</strong>{fullyPriced && <em> ({rupees(subtotal)})</em>}</span>
            </label>
            <button type="button" className="bagp-icon" aria-label="Move ticked dresses to likes" disabled={!chosen.length} onClick={moveToLikes}><HeartIcon /></button>
            <button type="button" className="bagp-icon" aria-label="Remove ticked dresses from bag" disabled={!chosen.length} onClick={removeChosen}><TrashIcon /></button>
          </div>

          {showShipBar && (
            <p className={`bagp-ship${remaining === 0 ? " is-free" : ""}`}>
              {remaining === 0
                ? <><strong>Free delivery</strong> on this order</>
                : <>Add <strong>{rupees(remaining)}</strong> more for free delivery</>}
            </p>
          )}

          <div className="bagp-list">
            {lines.map(({ line, card }) => {
              const slide = slideOf(card.id);
              const ticked = card.inStock && !unticked.includes(lineKey(line));
              const needsPick = unsizedId === card.id && card.sizes.length > 0 && !card.sizes.includes(line.size);
              const mrp = mrpOf(card.id, card.price);
              const off = discountPercent(card.price, mrp);
              // As many as the bag still has room for (MAX_PIECES in all), at most 10 of one.
              const maxQty = Math.max(line.qty, Math.min(10, line.qty + MAX_PIECES - bagPieces));
              const sub = [slide?.collectionName ? card.name : "", slide?.colourName].filter(Boolean).join(" · ");
              return (
                <article className={`bagp-card${needsPick ? " needs-size" : ""}${card.inStock ? "" : " is-sold"}`} key={lineKey(line)}>
                  <div className="bagp-photo">
                    <Photo id={card.photo} alt={card.name} />
                    <input
                      type="checkbox"
                      className="bagp-tick"
                      checked={ticked}
                      disabled={!card.inStock}
                      aria-label={`Order ${card.name}`}
                      onChange={(e) => tick(line, e.target.checked)}
                    />
                  </div>
                  <div className="bagp-info">
                    <button type="button" className="bagp-x" aria-label={`Remove ${card.name} from bag`} onClick={() => changeLine(line, null)}><CrossIcon /></button>
                    <strong className="bagp-brand">{slide?.collectionName || card.name}</strong>
                    {sub && <span className="bagp-name">{sub}</span>}
                    <div className="bagp-picks">
                      {card.sizes.length > 0 ? (
                        <label className={`bagp-pick${needsPick ? " is-wanted" : ""}`}>
                          <span>Size: {line.size || "Pick"}</span>
                          <ChevronDownIcon />
                          <select
                            value={line.size}
                            aria-label={`Size for ${card.name}`}
                            onChange={(e) => {
                              setError("");
                              setUnsizedId(null);
                              changeLine(line, { size: e.target.value });
                            }}
                          >
                            {!line.size && <option value="">Pick a size</option>}
                            {card.sizes.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                          </select>
                        </label>
                      ) : freeSizeCard(card) ? (
                        <span className="bagp-pick is-fixed"><span>Size: Free size</span></span>
                      ) : null}
                      <label className="bagp-pick">
                        <span>Qty: {line.qty}</span>
                        <ChevronDownIcon />
                        <select value={line.qty} aria-label={`Quantity for ${card.name}`} onChange={(e) => changeLine(line, { qty: Number(e.target.value) })}>
                          {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      </label>
                    </div>
                    {card.inStock ? (
                      <p className="bagp-price">
                        <b>{card.price > 0 ? rupees(card.price * line.qty) : priceText(card.price)}</b>
                        {off > 0 && <><s>{rupees(mrp * line.qty)}</s><em>{rupees((mrp - card.price) * line.qty)} Off</em></>}
                      </p>
                    ) : (
                      <p className="bagp-price is-sold">Sold out · remove it or keep it in likes</p>
                    )}
                    {rules.dispatchTime && card.inStock && (
                      <p className="bagp-ship-line"><TruckIcon /><span>{rules.dispatchTime}</span></p>
                    )}
                  </div>
                </article>
              );
            })}
            {missing.map((line) => (
              <article className="bagp-card is-sold" key={`gone-${lineKey(line)}`}>
                <div className="bagp-info">
                  <button type="button" className="bagp-x" aria-label="Remove from bag" onClick={() => changeLine(line, null)}><CrossIcon /></button>
                  <strong className="bagp-brand">A dress that is no longer available</strong>
                  <p className="bagp-price is-sold">Not charged</p>
                </div>
              </article>
            ))}
          </div>
          <RecentlyViewed exclude={bag.map((l) => l.id)} title="You looked at these" className="bagp-recent" max={6} />
        </div>

        <aside className="bagp-side" ref={priceRef}>
          <section className="bagp-bill" aria-label="Price details">
            <h3>Price Details ({count} {count === 1 ? "Item" : "Items"})</h3>
            {fullyPriced ? (
              <>
                <div className="bagp-bill-row"><span>Total MRP</span><span>{rupees(totalMrp)}</span></div>
                {totalMrp > subtotal && (
                  <div className="bagp-bill-row"><span>Discount on MRP</span><span className="is-save">−{rupees(totalMrp - subtotal)}</span></div>
                )}
                <div className="bagp-bill-row">
                  <span>Delivery</span>
                  <span className={deliveryFee === 0 ? "is-save" : undefined}>{deliveryFee === 0 ? "FREE" : rupees(deliveryFee)}</span>
                </div>
                <div className="bagp-bill-row is-total"><span>Total Amount</span><strong>{rupees(grandTotal)}</strong></div>
              </>
            ) : (
              <p className="bagp-bill-note">{chosen.length ? "We tell you the price of the ticked dresses on WhatsApp." : "Tick a dress to see its total."}</p>
            )}
            <p className="bagp-bill-note">
              No payment now · We confirm stock on WhatsApp first
              {rules.paymentMethods && <><br />Pay by {rules.paymentMethods} after we confirm</>}
            </p>
          </section>

          <div className="bagp-foot">
            {error && <p className="gentle-hint" role="status">{error}</p>}
            <p className="bagp-foot-count">{chosen.length} {chosen.length === 1 ? "Item" : "Items"} selected for order</p>
            <button type="button" className="bagp-order" disabled={!chosen.length} onClick={placeOrder}>
              Place Order{fullyPriced ? ` · ${rupees(grandTotal)}` : ""}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
