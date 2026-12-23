import { randomInt } from "node:crypto";
import { and, asc, count, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { orderItems, orders, products, settings } from "@/db/schema";
import { cleanPhone, PHONE_HELP, rupees, sizeLabel, whatsappUrl } from "./format";
import { BAG_FULL, MAX_PIECES } from "./order-rules";
import { deliveryFor, priceToday, todayInIndia } from "./pricing";
import { SITE } from "./site";
import { FEW_LEFT, moveStock, stockKey, stockState } from "./stock";

export const orderInput = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().max(30).transform((value, ctx) => {
    const phone = cleanPhone(value);
    if (!phone) ctx.addIssue({ code: "custom", message: PHONE_HELP });
    return phone ?? "";
  }),
  address: z.string().trim().max(400).default(""),
  note: z.string().trim().max(400).default(""),
  items: z
    .array(z.object({ id: z.number().int(), size: z.string().max(20), qty: z.number().int().min(1).max(MAX_PIECES, BAG_FULL) }))
    .min(1, "Your bag is empty.")
    // Every line holds a piece at least, so more lines than pieces is always too big (the same limit as the bag).
    .max(MAX_PIECES, BAG_FULL),
  /** Random id the bag makes for one checkout (one bag); repeats of it return the same order. */
  requestKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/).optional(),
});

export type OrderResult =
  | { ok: true; code: string; statusPath: string; whatsapp: string | null }
  | { ok: false; error: string };

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to read out on the phone
const newCode = () => `DC-${Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;
const GONE = "One dress in your bag is no longer sold. Remove it and try again.";
/** Tries at a free order code before giving up (see placeOrder). */
const CODE_TRIES = 5;
/** The biggest whole number the database keeps in an integer column. */
const INT_MAX = 2_147_483_647;
const TOO_BIG = "This order is too big to place here. Message us on WhatsApp and we will take it there.";
const SHOP_NOT_READY = "Orders are paused for a moment while the shop is being set up. Please call or message us and we will take your order.";
const NOT_SAVED = "We could not save your order just now. Try again in a moment, or message us on WhatsApp.";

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
export async function placeOrder(db: Db, raw: unknown, ip: string | null = null, makeCode: () => string = newCode): Promise<OrderResult> {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const input = parsed.data;

  // A checkout sent again (the first reply never reached the phone): the order it already made, not a new one.
  // Before the limits and stock checks, so a retry is never refused or counted twice.
  if (input.requestKey) {
    const saved = await savedForKey(db, input.requestKey, input.phone);
    if (saved) return saved;
  }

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
  if (pieces > MAX_PIECES) return { ok: false, error: BAG_FULL };

  const [shop] = await db.select().from(settings);
  // No shop details at all means the database was never set up (every shop page fails the same way, see
  // getSettings): never save an order with no delivery rule and nowhere to send it. The owner sees why in the log.
  if (!shop) {
    console.error("Order refused: the shop's settings row is missing. Run: npm run db:setup");
    return { ok: false, error: SHOP_NOT_READY };
  }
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
  const delivery = deliveryFor(subtotal, fullyPriced, shop);
  const total = subtotal + delivery;
  // The database keeps totals as whole numbers up to INT_MAX. The pieces cap keeps real orders far below it;
  // this is the last guard, with a shopper's message instead of a database error.
  if (!Number.isSafeInteger(total) || total > INT_MAX || lines.some((l) => l.price * l.qty > INT_MAX)) {
    return { ok: false, error: TOO_BIG };
  }

  // Order codes are random. Two orders drawing the same code is rare, but then the database refuses the second:
  // it simply tries again with a new code, a few times.
  let code = "";
  let token = "";
  for (let attempt = 1; ; attempt++) {
    code = makeCode();
    try {
      token = await saveOrder(code);
      break;
    } catch (e) {
      if (e instanceof Refused) return { ok: false, error: e.message };
      if (!isUniqueViolation(e)) throw e;
      // The same checkout sent twice at once: the other request saved it first. Reply with that order.
      if (input.requestKey) {
        const saved = await savedForKey(db, input.requestKey, input.phone);
        if (saved) return saved;
      }
      // Otherwise the code was taken.
      if (attempt >= CODE_TRIES) return { ok: false, error: NOT_SAVED };
    }
  }

  const message = orderMessage({ code, viewToken: token, name: input.name, address: input.address, note: input.note, total, fullyPriced }, lines);
  return { ok: true, code, statusPath: orderStatusPath(token), whatsapp: shop.whatsapp ? whatsappUrl(shop.whatsapp, message) : null };

  /** Saves the order under this code in one transaction, keeping its pieces; returns its status-page token. Throws Refused when stock ran out. */
  async function saveOrder(code: string): Promise<string> {
    return db.transaction(async (tx) => {
      // Keep the pieces now: lock the counted dresses' rows, check again what is left (another order may have
      // just taken some), and take this order's pieces off. Cancelling the order in admin puts them back.
      const counted = [...new Set(lines.filter((l) => rows.find((p) => p.id === l.productId)?.stock).map((l) => l.productId!))];
      if (counted.length) {
        const fresh = await tx
          .select({ id: products.id, name: products.name, sizes: products.sizes, stock: products.stock })
          .from(products)
          .where(inArray(products.id, counted))
          // Always in id order, like changeOrderStatus, so two saves never wait on each other in a circle.
          .orderBy(asc(products.id))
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
        .values({ code, name: input.name, phone: input.phone, address: input.address, note: input.note, total, fullyPriced, stockTaken: true, ip, requestKey: input.requestKey ?? null })
        .returning({ id: orders.id, viewToken: orders.viewToken });
      await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order!.id })));
      return order!.viewToken;
    });
  }
}

/** The shopper's own page for an order: status, pieces and total, nothing personal. */
export const orderStatusPath = (token: string) => `/order/${token}`;

type SavedOrder = { code: string; viewToken: string; name: string; address: string; note: string; total: number; fullyPriced: boolean };

/** The WhatsApp message for an order; the same text for the first reply and for a repeated checkout. */
function orderMessage(o: SavedOrder, lines: { name: string; size: string; qty: number; price: number }[]): string {
  const delivery = o.total - lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  return [
    `Hi Diya Closet! My order number is ${o.code}.`,
    "",
    ...lines.map((l) => `- ${l.name}, ${sizeLabel(l.size)} x ${l.qty}${l.price > 0 ? ` (${rupees(l.price * l.qty)})` : ""}`),
    ...(o.fullyPriced ? [`Delivery: ${delivery ? rupees(delivery) : "Free"}`, `Total: ${rupees(o.total)}`] : []),
    "",
    `Name: ${o.name}`,
    ...(o.address ? [`Address: ${o.address}`] : []),
    ...(o.note ? [`Note: ${o.note}`] : []),
    "",
    `Order status: ${new URL(orderStatusPath(o.viewToken), SITE).href}`,
  ].join("\n");
}

/**
 * The order already saved for this checkout key, as the same reply the shopper should have had the first time.
 * Null when the key is new. A different phone number with the same key gets an error, never someone's order.
 */
async function savedForKey(db: Db, key: string, phone: string): Promise<OrderResult | null> {
  const saved = await db.query.orders.findFirst({ where: eq(orders.requestKey, key), with: { items: { orderBy: asc(orderItems.id) } } });
  if (!saved) return null;
  if (saved.phone !== phone) return { ok: false, error: "This bag was already sent as an order. Refresh the page and try again." };
  const [shop] = await db.select({ whatsapp: settings.whatsapp }).from(settings);
  return { ok: true, code: saved.code, statusPath: orderStatusPath(saved.viewToken), whatsapp: shop?.whatsapp ? whatsappUrl(shop.whatsapp, orderMessage(saved, saved.items)) : null };
}

/** True for PostgreSQL's "unique value already there" error, however the driver wraps it. */
function isUniqueViolation(e: unknown): boolean {
  for (let err = e as { code?: string; cause?: unknown } | undefined, depth = 0; err && depth < 4; err = err.cause as typeof err, depth++) {
    if (err.code === "23505") return true;
  }
  return false;
}
