import { and, count, eq, gt, lt, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { products, stockAlerts } from "@/db/schema";
import { cleanPhone, PHONE_HELP } from "./format";

/**
 * "Tell me when it is back" for a sold-out dress or size. Only the phone number is kept, for the shop to message by
 * hand on WhatsApp once the piece is back; nothing is sent automatically.
 */
export const alertInput = z.object({
  productId: z.number().int().min(1).max(2 ** 31 - 1),
  size: z.string().max(20).default(""),
  phone: z.string().max(30).transform((value, ctx) => {
    const phone = cleanPhone(value);
    if (!phone) ctx.addIssue({ code: "custom", message: PHONE_HELP });
    return phone ?? "";
  }),
});

/** Asks allowed in one hour: a shopper asks for a few pieces, a flood hits one of these. */
export const ALERT_LIMITS = { perPhone: 10, perIp: 20, shop: 300 } as const;

export type AlertResult = { ok: true } | { ok: false; error: string };

const GONE = "This dress is no longer in the shop.";

export async function requestStockAlert(db: Db, raw: unknown, ip: string | null = null): Promise<AlertResult> {
  const parsed = alertInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the number and try again." };
  const { productId, phone } = parsed.data;

  const [product] = await db.select().from(products).where(eq(products.id, productId));
  if (!product || product.hidden) return { ok: false, error: GONE };
  // A free-size dress has no size to ask for; a dress sold out in every size may be asked for as a whole.
  const size = product.sizes.length ? parsed.data.size : "";
  if (size && !product.sizes.includes(size)) return { ok: false, error: "Pick one of this dress's sizes." };
  const soldOut = !product.inStock || (size !== "" && product.soldOutSizes.includes(size));
  if (!soldOut) {
    return { ok: false, error: size ? `Size ${size} is in stock now. Add it to your bag.` : "Pick the sold-out size you want." };
  }

  const hourAgo = gt(stockAlerts.createdAt, new Date(Date.now() - 60 * 60 * 1000));
  const [[byPhone], [byIp], [byShop]] = await Promise.all([
    db.select({ n: count() }).from(stockAlerts).where(and(eq(stockAlerts.phone, phone), hourAgo)),
    // Unknown IP: no per-IP limit (never one shared bucket); the phone and shop limits still apply.
    ip ? db.select({ n: count() }).from(stockAlerts).where(and(eq(stockAlerts.ip, ip), hourAgo)) : Promise.resolve([{ n: 0 }]),
    db.select({ n: count() }).from(stockAlerts).where(hourAgo),
  ]);
  if ((byPhone?.n ?? 0) >= ALERT_LIMITS.perPhone || (byIp?.n ?? 0) >= ALERT_LIMITS.perIp || (byShop?.n ?? 0) >= ALERT_LIMITS.shop) {
    return { ok: false, error: "Too many requests just now. Message us on WhatsApp instead." };
  }

  await forgetOldAlerts(db);
  // The same piece and phone again: one row, opened again (it may have been marked done before).
  await db.insert(stockAlerts).values({ productId, size, phone, ip })
    .onConflictDoUpdate({ target: [stockAlerts.productId, stockAlerts.size, stockAlerts.phone], set: { done: false, ip, createdAt: new Date() } });
  return { ok: true };
}

const DAY = 24 * 60 * 60 * 1000;

/** Forgets old asks: done ones after 60 days, any after 180 (a phone number is kept no longer than it helps). */
export async function forgetOldAlerts(db: Db, now = Date.now()) {
  await db.delete(stockAlerts).where(or(
    and(eq(stockAlerts.done, true), lt(stockAlerts.createdAt, new Date(now - 60 * DAY))),
    lt(stockAlerts.createdAt, new Date(now - 180 * DAY)),
  ));
}
