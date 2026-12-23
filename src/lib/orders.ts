import { randomInt } from "node:crypto";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { orderItems, orders, products, settings } from "@/db/schema";
import { cleanPhone, rupees, whatsappUrl } from "./format";
import { deliveryFor, priceToday, todayInIndia } from "./pricing";
import { FEW_LEFT, moveStock, stockKey, stockState } from "./stock";

export const orderInput = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().max(30).transform((value, ctx) => {
    const phone = cleanPhone(value);
    if (!phone) ctx.addIssue({ code: "custom", message: "Enter a 10 digit phone number." });
    return phone ?? "";
  }),
  address: z.string().trim().max(400).default(""),
  note: z.string().trim().max(400).default(""),
  items: z
    .array(z.object({ id: z.number().int(), size: z.string().max(20), qty: z.number().int().min(1).max(20) }))
    .min(1, "Your bag is empty.")
    .max(30),
});

export type OrderResult =
  | { ok: true; code: string; whatsapp: string | null }
  | { ok: false; error: string };

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to read out on the phone
const newCode = () => `DC-${Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;
const GONE = "One dress in your bag is no longer sold. Remove it and try again.";
/** Most pieces one order may hold, all lines together. A bigger order is arranged on WhatsApp. */
export const MAX_PIECES = 20;

/** A stock check that failed while the order was being saved; its message goes to the shopper. */
class Refused extends Error {}

/**
 * Why a counted size cannot be ordered through the bag, or null when it can.
 * More than left: refused. Only FEW_LEFT or fewer left (and the shop has WhatsApp): asked for on WhatsApp.
 */
function stockProblem(name: string, size: string, leftRaw: number, qty: number, askOnWhatsapp: boolean): string | null {
  const left = Math.max(0, leftRaw);
  const what = `${name}${size ? `, size ${size}` : ""}`;
  const only = `Only ${left} ${left === 1 ? "piece" : "pieces"} of ${what} ${left === 1 ? "is" : "are"} left.`;
  if (left === 0) return `${what} is sold out. Remove it and try again.`;
  if (askOnWhatsapp && left <= FEW_LEFT) return `${only} Ask us on WhatsApp and we will keep it for you.`;
  if (qty > left) return `${only} Lower the quantity and try again.`;
  return null;
}

/**
 * Orders allowed in one hour. All three together stop a flood: a new phone number for every order still hits
 * the IP limit, and many IPs still hit the shop-wide cap. Real shoppers place one or two.
 */
export const ORDER_LIMITS = { perPhone: 5, perIp: 8, shop: 30 } as const;

/**
 * Saves an order. Names and prices always come from the database, never from the browser.
 * `ip` is the shopper's address from a trusted source (src/lib/client-ip.ts), or null when unknown.
 */
export async function placeOrder(db: Db, raw: unknown, ip: string | null = null): Promise<OrderResult> {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const input = parsed.data;

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const lastHour = gt(orders.createdAt, hourAgo);
  const [[byPhone], [byIp], [byShop]] = await Promise.all([
    db.select({ n: count() }).from(orders).where(and(eq(orders.phone, input.phone), lastHour)),
    // Unknown IP: no per-IP limit (never one shared bucket for everybody); the phone and shop limits still apply.
    ip ? db.select({ n: count() }).from(orders).where(and(eq(orders.ip, ip), lastHour)) : Promise.resolve([{ n: 0 }]),
    db.select({ n: count() }).from(orders).where(lastHour),
  ]);
  if ((byShop?.n ?? 0) >= ORDER_LIMITS.shop) {
    return { ok: false, error: "We are getting a lot of orders right now. Message us on WhatsApp and we will take yours there." };
  }
  if ((byPhone?.n ?? 0) >= ORDER_LIMITS.perPhone || (byIp?.n ?? 0) >= ORDER_LIMITS.perIp) {
    return { ok: false, error: "You placed many orders just now. Message us on WhatsApp instead." };
  }

  // Ids from before the dresses moved into the database were below 1: those dresses are sold under new ids now.
  if (input.items.some((i) => i.id < 1 || i.id >= 2 ** 31)) return { ok: false, error: GONE };
  const rows = await db.query.products.findMany({
    where: inArray(products.id, input.items.map((i) => i.id)),
    with: { collection: true },
  });
  // The same dress in the same size on several lines counts as one line: M x 10 + M x 10 is M x 20.
  // Every check below (pieces cap, stock, price) runs on these joined lines.
  const merged = new Map<string, { product: (typeof rows)[number]; size: string; qty: number }>();
  for (const item of input.items) {
    const product = rows.find((p) => p.id === item.id);
    if (!product || product.hidden) return { ok: false, error: GONE };
    if (!product.inStock) return { ok: false, error: `${product.name} is sold out. Remove it and try again.` };
    if (product.sizes.length > 0) {
      if (!product.sizes.includes(item.size)) return { ok: false, error: `Pick a size for ${product.name}.` };
      if (product.soldOutSizes.includes(item.size)) return { ok: false, error: `Size ${item.size} of ${product.name} is sold out. Pick another size.` };
    }
    const size = stockKey(product.sizes, item.size);
    const key = `${product.id}|${size}`;
    const line = merged.get(key);
    if (line) line.qty += item.qty;
    else merged.set(key, { product, size, qty: item.qty });
  }

  const pieces = [...merged.values()].reduce((sum, l) => sum + l.qty, 0);
  if (pieces > MAX_PIECES) {
    return { ok: false, error: `One order can hold up to ${MAX_PIECES} pieces. For more, message us on WhatsApp.` };
  }

  const [shop] = await db.select().from(settings);
  // With a WhatsApp number, the last few pieces of a size are asked for there instead (see FEW_LEFT).
  const askOnWhatsapp = Boolean(shop?.whatsapp);

  const today = todayInIndia();
  const lines: { productId: number | null; name: string; size: string; qty: number; price: number }[] = [];
  for (const { product, size, qty } of merged.values()) {
    // Counted stock (null stock: the dress is not counted). Checked again, locked, when the order is saved.
    const refused = product.stock ? stockProblem(product.name, size, product.stock[size] ?? 0, qty, askOnWhatsapp) : null;
    if (refused) return { ok: false, error: refused };
    const { price } = priceToday(product, product.collection, today);
    lines.push({ productId: product.id, name: product.name, size, qty, price });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const fullyPriced = lines.every((l) => l.price > 0);
  // Same delivery rule as the bag, so the saved total and the WhatsApp message match what the shopper saw.
  const delivery = shop ? deliveryFor(subtotal, fullyPriced, shop) : 0;
  const total = subtotal + delivery;
  const code = newCode();

  try {
    await db.transaction(async (tx) => {
      // Keep the pieces now: lock the counted dresses' rows, check again what is left (another order may have
      // just taken some), and take this order's pieces off. Cancelling the order in admin puts them back.
      const counted = [...new Set(lines.filter((l) => rows.find((p) => p.id === l.productId)?.stock).map((l) => l.productId!))];
      if (counted.length) {
        const fresh = await tx
          .select({ id: products.id, name: products.name, sizes: products.sizes, stock: products.stock })
          .from(products)
          .where(inArray(products.id, counted))
          .for("update");
        for (const p of fresh) {
          if (!p.stock) continue;
          const mine = lines.filter((l) => l.productId === p.id);
          for (const l of mine) {
            const refused = stockProblem(p.name, l.size, p.stock[l.size] ?? 0, l.qty, askOnWhatsapp);
            if (refused) throw new Refused(refused);
          }
          const stock = moveStock(p.stock, p.sizes, mine, -1);
          await tx.update(products).set({ stock, ...stockState(p.sizes, stock) }).where(eq(products.id, p.id));
        }
      }
      const [order] = await tx
        .insert(orders)
        .values({ code, name: input.name, phone: input.phone, address: input.address, note: input.note, total, fullyPriced, stockTaken: true, ip })
        .returning({ id: orders.id });
      await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order!.id })));
    });
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.message };
    throw e;
  }

  const message = [
    `Hi Diya Closet! My order number is ${code}.`,
    "",
    ...lines.map((l) => `- ${l.name}${l.size ? `, size ${l.size}` : ""} x ${l.qty}${l.price > 0 ? ` (${rupees(l.price * l.qty)})` : ""}`),
    ...(fullyPriced ? [`Delivery: ${delivery ? rupees(delivery) : "Free"}`, `Total: ${rupees(total)}`] : []),
    "",
    `Name: ${input.name}`,
    ...(input.address ? [`Address: ${input.address}`] : []),
    ...(input.note ? [`Note: ${input.note}`] : []),
  ].join("\n");

  return { ok: true, code, whatsapp: shop?.whatsapp ? whatsappUrl(shop.whatsapp, message) : null };
}
