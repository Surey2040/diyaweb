import { randomInt } from "node:crypto";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { orderItems, orders, products, settings } from "@/db/schema";
import { ALL_SHOWCASE_ITEMS } from "./collection-catalog";
import { cleanPhone, rupees, whatsappUrl } from "./format";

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
    .array(z.object({ id: z.number().int().refine((n) => n !== 0, "Invalid item."), size: z.string().max(20), qty: z.number().int().min(1).max(20) }))
    .min(1, "Your bag is empty.")
    .max(30),
});

export type OrderResult =
  | { ok: true; code: string; whatsapp: string | null }
  | { ok: false; error: string };

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to read out on the phone
const newCode = () => `DC-${Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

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

  const dbIds = input.items.filter((i) => i.id > 0).map((i) => i.id);
  const rows = dbIds.length ? await db.select().from(products).where(inArray(products.id, dbIds)) : [];
  const lines: { productId: number | null; name: string; size: string; qty: number; price: number }[] = [];
  for (const item of input.items) {
    if (item.id < 0) {
      const showcase = ALL_SHOWCASE_ITEMS.find((s) => s.productId === item.id);
      if (!showcase) return { ok: false, error: "One dress in your bag is no longer sold. Remove it and try again." };
      const soldOut = new Set(showcase.soldOutSizes ?? []);
      const sizes = (showcase.sizes?.length ? showcase.sizes : ["S", "M", "L", "XL"]).filter((sz) => !soldOut.has(sz));
      if (sizes.length > 0 && !sizes.includes(item.size)) return { ok: false, error: `Pick a size for ${showcase.title}.` };
      lines.push({ productId: null, name: showcase.title, size: sizes.length ? item.size : "", qty: item.qty, price: showcase.price ?? 0 });
      continue;
    }

    const product = rows.find((p) => p.id === item.id);
    if (!product) return { ok: false, error: "One dress in your bag is no longer sold. Remove it and try again." };
    if (!product.inStock) return { ok: false, error: `${product.name} is sold out. Remove it and try again.` };
    if (product.sizes.length > 0 && !product.sizes.includes(item.size)) return { ok: false, error: `Pick a size for ${product.name}.` };
    lines.push({ productId: product.id, name: product.name, size: product.sizes.length ? item.size : "", qty: item.qty, price: product.price });
  }

  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const fullyPriced = lines.every((l) => l.price > 0);
  const code = newCode();

  await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({ code, name: input.name, phone: input.phone, address: input.address, note: input.note, total, fullyPriced })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order!.id })));
  });

  const [shop] = await db.select({ whatsapp: settings.whatsapp }).from(settings);
  const message = [
    `Hi Diya Closet! My order number is ${code}.`,
    "",
    ...lines.map((l) => `- ${l.name}${l.size ? `, size ${l.size}` : ""} x ${l.qty}${l.price > 0 ? ` (${rupees(l.price * l.qty)})` : ""}`),
    ...(fullyPriced ? [`Total: ${rupees(total)}`] : []),
    "",
    `Name: ${input.name}`,
    ...(input.address ? [`Address: ${input.address}`] : []),
    ...(input.note ? [`Note: ${input.note}`] : []),
  ].join("\n");

  return { ok: true, code, whatsapp: shop?.whatsapp ? whatsappUrl(shop.whatsapp, message) : null };
}
