/** Prices and offers. Pure functions, so the shop, the bag and the saved order all agree. */
import { rupees } from "./format";

/** Today's date in India as YYYY-MM-DD: offers start and end on India days. */
export const todayInIndia = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** True when `today` is inside the dates. A missing date leaves that side open. */
export const isRunning = (today: string, starts: string | null, ends: string | null) =>
  (!starts || starts <= today) && (!ends || today <= ends);

type PricedDress = { price: number; mrp: number; offerPrice: number; offerStarts: string | null; offerEnds: string | null };
type CollectionOffer = { discountPercent: number; discountStarts: string | null; discountEnds: string | null } | null | undefined;

export type Pricing = {
  /** What the shopper pays today. 0 means "Ask price". */
  price: number;
  /** The crossed-out price, or 0 when nothing is crossed out. */
  mrp: number;
  /** The last day of a running offer (YYYY-MM-DD), when it has one. */
  offerEnds?: string;
};

/**
 * Today's price: the lower of the dress's own offer and its collection's offer, when they are running.
 * The crossed-out price is the higher of the MRP and the normal price.
 */
export function priceToday(dress: PricedDress, collection: CollectionOffer, today = todayInIndia()): Pricing {
  const base = dress.price;
  if (base <= 0) return { price: 0, mrp: 0 };

  let price = base;
  let ends: string | null = null;
  if (dress.offerPrice > 0 && dress.offerPrice < base && isRunning(today, dress.offerStarts, dress.offerEnds)) {
    price = dress.offerPrice;
    ends = dress.offerEnds;
  }
  const pct = collection?.discountPercent ?? 0;
  if (collection && pct > 0 && pct < 100 && isRunning(today, collection.discountStarts, collection.discountEnds)) {
    const collectionPrice = Math.max(1, Math.round((base * (100 - pct)) / 100));
    if (collectionPrice < price) {
      price = collectionPrice;
      ends = collection.discountEnds;
    }
  }

  const was = Math.max(dress.mrp, base);
  return { price, mrp: was > price ? was : 0, ...(price < base && ends ? { offerEnds: ends } : {}) };
}

export type DeliveryRules = { deliveryFee: number; freeDeliveryFrom: number };

/** The delivery charge for a bag. Nothing is added while a price is still to be confirmed. */
export function deliveryFor(subtotal: number, fullyPriced: boolean, rules: DeliveryRules): number {
  if (rules.deliveryFee <= 0 || !fullyPriced || subtotal <= 0) return 0;
  if (rules.freeDeliveryFrom > 0 && subtotal >= rules.freeDeliveryFrom) return 0;
  return rules.deliveryFee;
}

/** "Free delivery" / "Free delivery above ₹999", or null when delivery is never free. */
export function freeDeliveryText({ deliveryFee, freeDeliveryFrom }: DeliveryRules): string | null {
  if (deliveryFee <= 0) return "Free delivery";
  return freeDeliveryFrom > 0 ? `Free delivery above ${rupees(freeDeliveryFrom)}` : null;
}

/** The delivery rule in one sentence, for the help page. */
export function deliveryRuleText({ deliveryFee, freeDeliveryFrom }: DeliveryRules): string {
  if (deliveryFee <= 0) return "Delivery is free on every order.";
  if (freeDeliveryFrom > 0) return `Delivery is ${rupees(deliveryFee)}, and free when your order is ${rupees(freeDeliveryFrom)} or more.`;
  return `Delivery is ${rupees(deliveryFee)} on every order.`;
}

/** "25 Dec" for an India date like 2026-12-25. */
export function shortDate(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return day;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}
