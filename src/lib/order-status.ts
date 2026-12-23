import { asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db/client";
import { orderItems, orders, products, type orderStatus } from "@/db/schema";
import { moveStock, stockKey, stockState, TAKES_STOCK } from "./stock";

type Status = (typeof orderStatus.enumValues)[number];

/** A status change that cannot happen (not enough pieces to take back); its message goes to the admin. */
class Refused extends Error {}

/**
 * Changes an order's status and moves its pieces in or out of the counted stock when needed
 * (out while new, confirmed, sent or done; back in when cancelled).
 *
 * Safe when two changes arrive at once: the order row is locked first, then the dresses' rows in id order
 * (placeOrder locks dresses in the same order, so the two never wait on each other in a circle). The second
 * change waits, then sees the first one's result, so pieces move once and no count is overwritten.
 */
export async function changeOrderStatus(db: Db, id: number, status: Status): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await db.transaction(async (tx) => {
      const [order] = await tx.select({ stockTaken: orders.stockTaken }).from(orders).where(eq(orders.id, id)).for("update");
      if (!order) throw new Refused("This order is gone. Refresh the page.");
      const take = TAKES_STOCK.has(status);
      if (take !== order.stockTaken) {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
        const ids = [...new Set(items.flatMap((i) => (i.productId === null ? [] : [i.productId])))];
        if (ids.length) {
          const dresses = await tx
            .select({ id: products.id, name: products.name, sizes: products.sizes, stock: products.stock })
            .from(products)
            .where(inArray(products.id, ids))
            .orderBy(asc(products.id))
            .for("update");
          for (const p of dresses) {
            if (!p.stock) continue; // This dress does not count stock.
            const lines = items.filter((i) => i.productId === p.id);
            if (take) {
              // Taking pieces again (say a cancelled order moved back): never below 0.
              for (const l of lines) {
                const key = stockKey(p.sizes, l.size);
                const left = p.stock[key];
                if (left !== undefined && left < l.qty) {
                  throw new Refused(`Only ${Math.max(0, left)} of ${p.name}${key ? `, size ${key}` : ""} left, so this order cannot take its pieces again.`);
                }
              }
            }
            const stock = moveStock(p.stock, p.sizes, lines, take ? -1 : 1);
            await tx.update(products).set({ stock, ...stockState(p.sizes, stock) }).where(eq(products.id, p.id));
          }
        }
      }
      await tx.update(orders).set({ status, stockTaken: take }).where(eq(orders.id, id));
    });
    return { ok: true };
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.message };
    throw e;
  }
}
