import { eq, sql } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { collections, orderItems, orders, products, settings } from "@/db/schema";
import { rupees } from "@/lib/format";
import { changeOrderStatus } from "@/lib/order-status";
import { ORDER_LIMITS, placeOrder } from "@/lib/orders";
import { BAG_FULL } from "@/lib/order-rules";
import { priceToday, todayInIndia } from "@/lib/pricing";

/*
 * Ready for online payment (Razorpay): the amount to charge must come only from the server, be a whole number of
 * rupees (so paise = rupees x 100 is exact), match what the shopper saw, never be charged twice for one checkout,
 * and never sell the same last piece to two people.
 */

type DressOver = Partial<typeof products.$inferInsert>;
async function addDress(db: Db, over: DressOver = {}): Promise<number> {
  const [row] = await db.insert(products).values({ name: "Test kurti", price: 500, sizes: ["S", "M", "L"], ...over }).returning({ id: products.id });
  return row!.id;
}
async function freshShop(over: Partial<typeof settings.$inferInsert> = {}): Promise<Db> {
  const db = await openLocal();
  await db.insert(settings).values({ deliveryFee: 60, freeDeliveryFrom: 999, whatsapp: "919999999999", ...over });
  return db;
}
/** Moves every order back two hours, so the hourly order limits never get in the way of other checks. */
const ageOrders = (db: Db) => db.update(orders).set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) });
let phoneNo = 9000000000;
const nextPhone = () => String(++phoneNo);
const order = (items: object[], over: object = {}) => ({ name: "Test Customer", phone: nextPhone(), address: "", note: "", items, ...over });
const savedOrder = async (db: Db, code: string) => (await db.select().from(orders).where(eq(orders.code, code)))[0]!;
const savedLines = async (db: Db, orderId: number) => db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
const key = (n: number) => `checkout-key-${String(n).padStart(8, "0")}`;

describe("the amount comes only from the server", () => {
  let db: Db;
  let id: number;
  beforeAll(async () => {
    db = await freshShop();
    id = await addDress(db, { price: 1250, mrp: 2000 });
  });
  afterEach(() => ageOrders(db));

  it.each([
    ["a price on the line", { price: 1 }, {}],
    ["a total on the order", {}, { total: 1 }],
    ["an amount on the order", {}, { amount: 100 }],
    ["an MRP on the line", { mrp: 1 }, {}],
    ["a discount on the order", {}, { discount: 99 }],
    ["a delivery fee of 0", {}, { deliveryFee: 0, delivery: 0 }],
    ["fully priced false", {}, { fullyPriced: false }],
    ["a status of paid", {}, { status: "done", paid: true }],
    ["a different name for the dress", { name: "Free dress" }, {}],
  ])("ignores %s sent by the browser", async (_l, lineExtra, orderExtra) => {
    const result = await placeOrder(db, order([{ id, size: "M", qty: 2, ...lineExtra }], orderExtra));
    if (!result.ok) throw new Error(result.error);
    const saved = await savedOrder(db, result.code);
    expect(saved).toMatchObject({ total: 2500, fullyPriced: true, status: "new" });
    const [line] = await savedLines(db, saved.id);
    expect(line).toMatchObject({ name: "Test kurti", price: 1250, qty: 2 });
  });
});

describe("totals: whole rupees, delivery rule, and the same figure in the WhatsApp message", () => {
  let db: Db;
  const ids: Record<string, number> = {};
  beforeAll(async () => {
    db = await freshShop();
    for (const [name, price] of [["p1", 1], ["p333", 333], ["p500", 500], ["p998", 998], ["p999", 999], ["p1299", 1299], ["p4999", 4999]] as const) {
      ids[name] = await addDress(db, { name, price });
    }
    ids.saree = await addDress(db, { name: "saree", price: 749, sizes: [] });
  });
  afterEach(() => ageOrders(db));

  it.each([
    ["one piece below free delivery", [["p500", 1]], 500, 60],
    ["just under free delivery", [["p998", 1]], 998, 60],
    ["exactly the free-delivery total", [["p999", 1]], 999, 0],
    ["two pieces reach free delivery", [["p500", 2]], 1000, 0],
    ["₹1 dress", [["p1", 1]], 1, 60],
    ["three odd prices", [["p333", 3]], 999, 0],
    ["mixed lines", [["p333", 1], ["p500", 1]], 833, 60],
    ["a big order", [["p4999", 4]], 19996, 0],
    ["twenty pieces", [["p1299", 20]], 25980, 0],
    ["free-size saree", [["saree", 1]], 749, 60],
    ["saree and kurti", [["saree", 1], ["p500", 1]], 1249, 0],
    ["the same dress on two lines", [["p333", 1], ["p333", 1]], 666, 60],
  ] as const)("%s", async (_l, cart, subtotal, delivery) => {
    const items = cart.map(([n, qty]) => ({ id: ids[n]!, size: n === "saree" ? "" : "M", qty }));
    const result = await placeOrder(db, order(items));
    if (!result.ok) throw new Error(result.error);
    const saved = await savedOrder(db, result.code);
    expect(saved.total).toBe(subtotal + delivery);
    expect(Number.isSafeInteger(saved.total)).toBe(true);
    expect(Number.isSafeInteger(saved.total * 100)).toBe(true); // paise for the payment gateway
    const lines = await savedLines(db, saved.id);
    expect(lines.reduce((s, l) => s + l.price * l.qty, 0)).toBe(subtotal);
    const text = decodeURIComponent(result.whatsapp!);
    expect(text).toContain(`Total: ${rupees(saved.total)}`);
    expect(text).toContain(`Delivery: ${delivery ? rupees(delivery) : "Free"}`);
  });
});

describe("offers: the order pays exactly the price the shop showed today", () => {
  let db: Db;
  afterEach(() => ageOrders(db));
  beforeAll(async () => {
    db = await freshShop({ deliveryFee: 0 });
  });
  const today = todayInIndia();
  const shift = (days: number) => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  it.each([
    ["a running dress offer", { price: 1000, offerPrice: 700 }, 0, 700],
    ["a dress offer ending today", { price: 1000, offerPrice: 700, offerEnds: today }, 0, 700],
    ["a dress offer that ended yesterday", { price: 1000, offerPrice: 700, offerEnds: shift(-1) }, 0, 1000],
    ["a dress offer starting tomorrow", { price: 1000, offerPrice: 700, offerStarts: shift(1) }, 0, 1000],
    ["a collection 25% off", { price: 1000 }, 25, 750],
    ["the lower of the two offers", { price: 1000, offerPrice: 800 }, 30, 700],
  ] as const)("%s", async (_l, over, pct, want) => {
    const [c] = await db.insert(collections).values({ slug: `c-${Math.random().toString(36).slice(2)}`, name: "C", discountPercent: pct }).returning({ id: collections.id });
    const id = await addDress(db, { ...over, collectionId: c!.id });
    const shown = priceToday({ mrp: 0, offerPrice: 0, offerStarts: null, offerEnds: null, ...over }, { discountPercent: pct, discountStarts: null, discountEnds: null }, today);
    expect(shown.price).toBe(want);
    const result = await placeOrder(db, order([{ id, size: "M", qty: 1 }]));
    if (!result.ok) throw new Error(result.error);
    expect((await savedOrder(db, result.code)).total).toBe(want);
  });
});

describe("one checkout is one order, even when sent again", () => {
  let db: Db;
  let id: number;
  beforeAll(async () => {
    db = await freshShop();
    id = await addDress(db, { price: 800 });
  });

  it("the same key twice gives the same order, saved once", async () => {
    const o = order([{ id, size: "M", qty: 1 }], { requestKey: key(1) });
    const a = await placeOrder(db, o);
    const b = await placeOrder(db, o);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.code).toBe(a.code);
    expect(b.statusPath).toBe(a.statusPath);
    expect(b.whatsapp).toBe(a.whatsapp);
    expect((await db.select().from(orders).where(eq(orders.requestKey, key(1))))).toHaveLength(1);
  });

  it("five at the same moment still make one order", async () => {
    const o = order([{ id, size: "M", qty: 1 }], { requestKey: key(2) });
    const results = await Promise.all(Array.from({ length: 5 }, () => placeOrder(db, o)));
    const codes = new Set(results.map((r) => (r.ok ? r.code : r.error)));
    expect(codes.size).toBe(1);
    expect(results.every((r) => r.ok)).toBe(true);
    expect((await db.select().from(orders).where(eq(orders.requestKey, key(2))))).toHaveLength(1);
  });

  it("a repeat is answered even after the hourly limits are reached", async () => {
    const o = order([{ id, size: "M", qty: 1 }], { requestKey: key(3) });
    const first = await placeOrder(db, o);
    for (let i = 0; i < ORDER_LIMITS.perPhone; i++) await placeOrder(db, { ...o, requestKey: key(100 + i) });
    const again = await placeOrder(db, o);
    expect(again.ok && first.ok && again.code === first.code).toBe(true);
  });

  it("someone else's phone with the same key never sees that order", async () => {
    const o = order([{ id, size: "M", qty: 1 }], { requestKey: key(4) });
    await placeOrder(db, o);
    const other = await placeOrder(db, { ...o, phone: nextPhone() });
    expect(other).toEqual({ ok: false, error: expect.stringContaining("already sent") });
  });

  it.each([
    ["too short", "abc"],
    ["15 letters", "a".repeat(15)],
    ["65 letters", "a".repeat(65)],
    ["spaces", "checkout key with spaces"],
    ["quotes", "checkout'key--0000000"],
    ["slashes", "checkout/key/00000000"],
  ])("a bad key is refused (%s)", async (_l, requestKey) => {
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }], { requestKey }))).ok).toBe(false);
  });

  it.each([["16 letters", "a".repeat(16)], ["64 letters", "b".repeat(64)], ["a uuid", "5f2b8c1e-0a3d-4c7e-9b1f-2d4e6a8c0b1d"]])("a good key is taken (%s)", async (_l, requestKey) => {
    await ageOrders(db);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }], { requestKey }))).ok).toBe(true);
  });
});

describe("pieces: kept for an order, never sold twice", () => {
  let db: Db;
  beforeAll(async () => {
    db = await freshShop();
  });
  afterEach(() => ageOrders(db));
  const stockOf = async (id: number) => (await db.select({ s: products.stock }).from(products).where(eq(products.id, id)))[0]!.s;

  it("an order takes its pieces off at once", async () => {
    const id = await addDress(db, { stock: { S: 5, M: 5, L: 5 } });
    const r = await placeOrder(db, order([{ id, size: "M", qty: 2 }]));
    expect(r.ok).toBe(true);
    expect(await stockOf(id)).toEqual({ S: 5, M: 3, L: 5 });
  });

  it("more than is left is refused, and nothing is taken", async () => {
    const id = await addDress(db, { stock: { S: 5, M: 4, L: 5 } });
    const r = await placeOrder(db, order([{ id, size: "M", qty: 5 }]));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Only 4 pieces") });
    expect(await stockOf(id)).toEqual({ S: 5, M: 4, L: 5 });
  });

  it.each([[1], [2]])("with WhatsApp, the last %d piece(s) are asked for there", async (left) => {
    const id = await addDress(db, { stock: { S: 5, M: left, L: 5 } });
    const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Ask us on WhatsApp") });
  });

  it("a sold-out size is refused", async () => {
    const id = await addDress(db, { stock: { S: 5, M: 0, L: 5 }, soldOutSizes: ["M"] });
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]))).ok).toBe(false);
  });

  it("two shoppers racing for the same pieces: only one gets them", async () => {
    const id = await addDress(db, { stock: { S: 0, M: 5, L: 0 } });
    const [a, b] = await Promise.all([placeOrder(db, order([{ id, size: "M", qty: 3 }])), placeOrder(db, order([{ id, size: "M", qty: 3 }]))]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect((await stockOf(id))!.M).toBe(2);
  });

  it("ten shoppers for six pieces never go below zero", async () => {
    const id = await addDress(db, { stock: { S: 0, M: 9, L: 0 } });
    const results = await Promise.all(Array.from({ length: 10 }, () => placeOrder(db, order([{ id, size: "M", qty: 1 }]))));
    const sold = results.filter((r) => r.ok).length;
    const left = (await stockOf(id))!.M!;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(sold + left).toBe(9);
  });

  it("the whole dress sells out when its last counted size goes", async () => {
    const id = await addDress(db, { sizes: ["M"], stock: { M: 3 } });
    expect((await placeOrder(db, order([{ id, size: "M", qty: 3 }]))).ok).toBe(true);
    const [p] = await db.select().from(products).where(eq(products.id, id));
    expect(p).toMatchObject({ inStock: false, soldOutSizes: ["M"] });
  });

  it("a free-size saree counts under one number", async () => {
    const id = await addDress(db, { sizes: [], stock: { "": 6 } });
    expect((await placeOrder(db, order([{ id, size: "", qty: 2 }]))).ok).toBe(true);
    expect(await stockOf(id)).toEqual({ "": 4 });
  });
});

describe("status changes move the pieces right", () => {
  let db: Db;
  let id: number;
  let orderId: number;
  const stockOf = async () => (await db.select({ s: products.stock }).from(products).where(eq(products.id, id)))[0]!.s!;
  beforeAll(async () => {
    db = await freshShop();
    id = await addDress(db, { stock: { S: 0, M: 10, L: 0 } });
    const r = await placeOrder(db, order([{ id, size: "M", qty: 4 }]));
    if (!r.ok) throw new Error(r.error);
    orderId = (await savedOrder(db, r.code)).id;
  });

  it.each([
    ["confirmed keeps them", "confirmed", 6],
    ["sent keeps them", "sent", 6],
    ["cancelled puts them back", "cancelled", 10],
    ["cancelled again does not add them twice", "cancelled", 10],
    ["back to new takes them again", "new", 6],
    ["done keeps them", "done", 6],
    ["cancelled from done puts them back", "cancelled", 10],
  ] as const)("%s", async (_l, status, left) => {
    expect(await changeOrderStatus(db, orderId, status)).toEqual({ ok: true });
    expect((await stockOf()).M).toBe(left);
  });

  it("taking the pieces again is refused when they were sold meanwhile", async () => {
    await db.update(products).set({ stock: { S: 0, M: 2, L: 0 } }).where(eq(products.id, id));
    const r = await changeOrderStatus(db, orderId, "confirmed");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Only 2") });
    expect((await stockOf()).M).toBe(2);
    expect((await db.select().from(orders).where(eq(orders.id, orderId)))[0]!.status).toBe("cancelled");
  });

  it("an order that is gone says so", async () => {
    expect(await changeOrderStatus(db, 999999, "confirmed")).toEqual({ ok: false, error: expect.stringContaining("gone") });
  });

  it("two admins cancelling at once put the pieces back once", async () => {
    await db.update(products).set({ stock: { S: 0, M: 10, L: 0 } }).where(eq(products.id, id));
    await changeOrderStatus(db, orderId, "new");
    expect((await stockOf()).M).toBe(6);
    await Promise.all([changeOrderStatus(db, orderId, "cancelled"), changeOrderStatus(db, orderId, "cancelled")]);
    expect((await stockOf()).M).toBe(10);
  });
});

describe("hourly order limits", () => {
  it("a sixth order from one phone in an hour is refused", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    const phone = nextPhone();
    for (let i = 0; i < ORDER_LIMITS.perPhone; i++) expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }], { phone }))).ok).toBe(true);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }], { phone }))).ok).toBe(false);
    await ageOrders(db);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }], { phone }))).ok).toBe(true);
  });

  it("a ninth order from one IP is refused, even with new phone numbers", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    for (let i = 0; i < ORDER_LIMITS.perIp; i++) expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), "1.2.3.4")).ok).toBe(true);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), "1.2.3.4")).ok).toBe(false);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), "5.6.7.8")).ok).toBe(true);
  });

  it("an unknown IP is never one shared bucket", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    for (let i = 0; i < ORDER_LIMITS.perIp + 2; i++) expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), null)).ok).toBe(true);
  });

  it("the whole shop takes at most 30 an hour", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    for (let i = 0; i < ORDER_LIMITS.shop; i++) expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), `10.0.${i}.1`)).ok).toBe(true);
    expect((await placeOrder(db, order([{ id, size: "M", qty: 1 }]), "10.9.9.9")).ok).toBe(false);
  });
});

describe("what an order may hold", () => {
  let db: Db;
  const ids: Record<string, number> = {};
  beforeAll(async () => {
    db = await freshShop();
    ids.kurti = await addDress(db);
    ids.saree = await addDress(db, { name: "Saree", sizes: [] });
    ids.hidden = await addDress(db, { hidden: true });
    ids.soldOut = await addDress(db, { inStock: false });
    ids.soldSize = await addDress(db, { soldOutSizes: ["M"] });
  });
  afterEach(() => ageOrders(db));
  const line = (over: object = {}) => ({ id: ids.kurti, size: "M", qty: 1, ...over });

  it.each([
    ["no name", { name: "" }],
    ["a one-letter name", { name: "A" }],
    ["only spaces", { name: "     " }],
    ["a name of 81 letters", { name: "a".repeat(81) }],
    ["a bad phone", { phone: "12345" }],
    ["a phone of 31 characters", { phone: "9".repeat(31) }],
    ["an address of 401 letters", { address: "a".repeat(401) }],
    ["a note of 401 letters", { note: "a".repeat(401) }],
    ["no items", { items: [] }],
    ["items not a list", { items: "all" }],
    ["21 lines", { items: Array.from({ length: 21 }, () => line()) }],
  ])("refuses %s", async (_l, over) => {
    expect((await placeOrder(db, { ...order([line()]), ...over })).ok).toBe(false);
  });

  it.each([
    ["0 pieces", line({ qty: 0 })],
    ["minus pieces", line({ qty: -1 })],
    ["half a piece", line({ qty: 1.5 })],
    ["pieces as text", line({ qty: "2" })],
    ["21 pieces", line({ qty: 21 })],
    ["id as text", line({ id: "1" })],
    ["id 0", line({ id: 0 })],
    ["a minus id", line({ id: -7 })],
    ["an id past the database's range", line({ id: 2 ** 31 })],
    ["a dress that does not exist", line({ id: 987654 })],
    ["a hidden dress", line({ id: ids.hidden })],
    ["a sold-out dress", line({ id: ids.soldOut })],
    ["a sold-out size", line({ id: ids.soldSize })],
    ["no size for a sized dress", line({ size: "" })],
    ["a size the dress does not have", line({ size: "XXXL" })],
    ["a size of 21 letters", line({ size: "M".repeat(21) })],
  ])("refuses a line with %s", async (_l, bad) => {
    expect((await placeOrder(db, order([bad]))).ok).toBe(false);
  });

  it("20 pieces is fine; the same size on two lines counts together", async () => {
    expect((await placeOrder(db, order([line({ qty: 20 })]))).ok).toBe(true);
    expect(await placeOrder(db, order([line({ qty: 10 }), line({ qty: 11 })]))).toEqual({ ok: false, error: BAG_FULL });
    expect(await placeOrder(db, order([line({ qty: 10 }), line({ qty: 10, size: "L" }), line({ qty: 1, size: "S" })]))).toEqual({ ok: false, error: BAG_FULL });
  });

  it("a free-size saree is saved without a size, even if one was sent", async () => {
    const r = await placeOrder(db, order([{ id: ids.saree, size: "S", qty: 1 }]));
    if (!r.ok) throw new Error(r.error);
    expect((await savedLines(db, (await savedOrder(db, r.code)).id))[0]!.size).toBe("");
  });

  it("keeps text exactly as typed (no HTML is run, names with quotes are fine)", async () => {
    const name = `Priya "O'Brien" <b>`;
    const r = await placeOrder(db, order([line()], { name, note: "<script>alert(1)</script>" }));
    if (!r.ok) throw new Error(r.error);
    expect((await savedOrder(db, r.code)).name).toBe(name);
  });

  it("trims spaces around the name, address and note", async () => {
    const r = await placeOrder(db, order([line()], { name: "  Priya  ", address: "  12 Street  ", note: "  gift  " }));
    if (!r.ok) throw new Error(r.error);
    expect(await savedOrder(db, r.code)).toMatchObject({ name: "Priya", address: "12 Street", note: "gift" });
  });
});

describe("Ask-price dresses (no online payment possible until the shop sets a price)", () => {
  it("are saved with an open total and no delivery charge", async () => {
    const db = await freshShop();
    const ask = await addDress(db, { price: 0 });
    const priced = await addDress(db, { price: 600 });
    const r = await placeOrder(db, order([{ id: ask, size: "M", qty: 1 }, { id: priced, size: "M", qty: 1 }]));
    if (!r.ok) throw new Error(r.error);
    const saved = await savedOrder(db, r.code);
    expect(saved).toMatchObject({ fullyPriced: false, total: 600 });
    expect(decodeURIComponent(r.whatsapp!)).not.toContain("Total:");
  });
});

describe("order codes and status links", () => {
  it("codes look like DC-AB12CD (no I, O, 0 or 1) and never repeat", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    const codes = new Set<string>();
    for (let i = 0; i < 25; i++) {
      const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]), `10.1.${i}.1`);
      if (!r.ok) throw new Error(r.error);
      expect(r.code).toMatch(/^DC-[A-HJ-NP-Z2-9]{6}$/);
      expect(r.statusPath).toMatch(/^\/order\/[0-9a-f-]{36}$/);
      codes.add(r.code);
      if (i % 4 === 3) await ageOrders(db);
    }
    expect(codes.size).toBe(25);
  });

  it("a code that is taken is drawn again", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    await placeOrder(db, order([{ id, size: "M", qty: 1 }]), null, () => "DC-AAAAAA");
    const draws = ["DC-AAAAAA", "DC-AAAAAA", "DC-BBBBBB"];
    const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]), null, () => draws.shift()!);
    expect(r.ok && r.code).toBe("DC-BBBBBB");
  });

  it("gives up kindly when every draw is taken", async () => {
    const db = await freshShop();
    const id = await addDress(db);
    await placeOrder(db, order([{ id, size: "M", qty: 1 }]), null, () => "DC-CCCCCC");
    const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]), null, () => "DC-CCCCCC");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("could not save") });
    expect((await db.select().from(orders))).toHaveLength(1);
  });

  it("no order is saved when the shop was never set up", async () => {
    const db = await openLocal();
    const id = await addDress(db);
    const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("paused") });
    expect(await db.select().from(orders)).toHaveLength(0);
  });

  it("without a shop WhatsApp number there is no WhatsApp link, and the last pieces can be ordered", async () => {
    const db = await freshShop({ whatsapp: "" });
    const id = await addDress(db, { stock: { S: 0, M: 1, L: 0 } });
    const r = await placeOrder(db, order([{ id, size: "M", qty: 1 }]));
    expect(r.ok && r.whatsapp).toBe(null);
  });

  it("the database refuses a negative total or stock, whatever the code does", async () => {
    const db = await freshShop();
    await expect(db.execute(sql`insert into orders (code, name, phone, total, fully_priced) values ('DC-NEG000', 'x', '1', -1, true)`)).rejects.toThrow();
    const id = await addDress(db);
    await expect(db.update(products).set({ stock: { M: -1 } }).where(eq(products.id, id))).rejects.toThrow();
  });
});
