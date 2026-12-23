import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { orderItems, orders, products } from "@/db/schema";
import { seedIfEmpty } from "@/db/seed";
import { changeOrderStatus } from "@/lib/order-status";
import { placeOrder } from "@/lib/orders";

let db: Db;
let dress: number;

const stock = async () => (await db.select().from(products).where(eq(products.id, dress)))[0]!;

/** An order for 1 x M, saved as it would be by an older version (pieces not taken yet) unless `taken`. */
async function makeOrder(taken: boolean, status: "new" | "cancelled" = "new") {
  const [o] = await db.insert(orders).values({ code: `DC-T${Math.random().toString(36).slice(2, 8)}`, name: "Test", phone: "919000000001", total: 900, fullyPriced: true, status, stockTaken: taken }).returning();
  await db.insert(orderItems).values({ orderId: o!.id, productId: dress, name: "Lock kurti", size: "M", qty: 1, price: 900 });
  return o!.id;
}

beforeEach(async () => {
  db = await openLocal();
  await seedIfEmpty(db);
  const [row] = await db.insert(products).values({ name: "Lock kurti", price: 900, sizes: ["M"], stock: { M: 5 } }).returning();
  dress = row!.id;
}, 60_000);

describe("order status and stock", () => {
  it("confirming the same order twice at once takes its pieces once (concurrent confirmation)", async () => {
    const id = await makeOrder(false);
    const results = await Promise.all([changeOrderStatus(db, id, "confirmed"), changeOrderStatus(db, id, "confirmed")]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect((await stock()).stock).toEqual({ M: 4 });
  });

  it("cancelling the same order twice at once puts its pieces back once", async () => {
    const id = await makeOrder(true);
    await db.update(products).set({ stock: { M: 4 } }).where(eq(products.id, dress));
    await Promise.all([changeOrderStatus(db, id, "cancelled"), changeOrderStatus(db, id, "cancelled")]);
    expect((await stock()).stock).toEqual({ M: 5 });
  });

  it("a cancel and a new order at once both count: nothing is overwritten", async () => {
    const id = await makeOrder(true);
    await db.update(products).set({ stock: { M: 4 } }).where(eq(products.id, dress));
    const order = { name: "Other Shopper", phone: "9000000002", address: "", note: "", items: [{ id: dress, size: "M", qty: 1 }] };
    await Promise.all([changeOrderStatus(db, id, "cancelled"), placeOrder(db, order)]);
    expect((await stock()).stock).toEqual({ M: 4 }); // 4 + 1 back - 1 taken
  });

  it("will not take pieces below 0 when a cancelled order moves back", async () => {
    const id = await makeOrder(false, "cancelled");
    await db.update(products).set({ stock: { M: 0 }, soldOutSizes: ["M"], inStock: false }).where(eq(products.id, dress));
    expect(await changeOrderStatus(db, id, "new")).toMatchObject({ ok: false, error: expect.stringMatching(/Only 0 of Lock kurti, size M left/) });
    expect((await stock()).stock).toEqual({ M: 0 });
    expect((await db.select().from(orders).where(eq(orders.id, id)))[0]).toMatchObject({ status: "cancelled", stockTaken: false });
  });

  it("the database refuses a count below 0", async () => {
    await expect(db.update(products).set({ stock: { M: -1 } }).where(eq(products.id, dress))).rejects.toThrow();
    expect((await stock()).stock).toEqual({ M: 5 });
  });
});
