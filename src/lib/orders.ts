import { randomInt } from "node:crypto";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { orderItems, orders, products, settings } from "@/db/schema";
import { cleanPhone, rupees, whatsappUrl } from "./format";
import { deliveryFor, priceToday, todayInIndia } from "./pricing";
import { stockKey } from "./stock";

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

/** Saves an order. Names and prices always come from the database, never from the browser. */
export async function placeOrder(db: Db, raw: unknown): Promise<OrderResult> {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const input = parsed.data;

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [recent] = await db
    .select({ n: count() })
    .from(orders)
    .where(and(eq(orders.phone, input.phone), gt(orders.createdAt, hourAgo)));
  if ((recent?.n ?? 0) >= 5) return { ok: false, error: "You placed many orders just now. Message us on WhatsApp instead." };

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

  const today = todayInIndia();
  const lines: { productId: number | null; name: string; size: string; qty: number; price: number }[] = [];
  for (const { product, size, qty } of merged.values()) {
    // Counted stock: never take an order for more pieces than are left. Null stock means the dress is not counted.
    if (product.stock) {
      const left = Math.max(0, product.stock[size] ?? 0);
      if (qty > left) {
        const what = `${product.name}${size ? `, size ${size}` : ""}`;
        return { ok: false, error: `Only ${left} ${left === 1 ? "piece" : "pieces"} of ${what} ${left === 1 ? "is" : "are"} left. Lower the quantity and try again.` };
      }
    }
    const { price } = priceToday(product, product.collection, today);
    lines.push({ productId: product.id, name: product.name, size, qty, price });
  }

  const [shop] = await db.select().from(settings);
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const fullyPriced = lines.every((l) => l.price > 0);
  // Same delivery rule as the bag, so the saved total and the WhatsApp message match what the shopper saw.
  const delivery = shop ? deliveryFor(subtotal, fullyPriced, shop) : 0;
  const total = subtotal + delivery;
  const code = newCode();

  await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({ code, name: input.name, phone: input.phone, address: input.address, note: input.note, total, fullyPriced })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order!.id })));
  });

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
