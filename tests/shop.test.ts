import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { collections, orderItems, orders, products, settings, subcategories } from "@/db/schema";
import { seedIfEmpty } from "@/db/seed";
import { importShowcase, importSubcategories, SHOWCASE } from "@/db/showcase";
import { canMessage, cleanPhone, PHONE_HELP, rupees, slugify } from "@/lib/format";
import { placeOrder } from "@/lib/orders";
import { BAG_FULL } from "@/lib/order-rules";
import { fewLeftOf } from "@/lib/stock";
import { deliveryFor, priceToday, todayInIndia } from "@/lib/pricing";
import { storePhoto } from "@/lib/photos";
import { createToken, isValidToken } from "@/lib/token";

let db: Db;
let kurti: number, saree: number;

beforeAll(async () => {
  db = await openLocal();
  await seedIfEmpty(db);
  const rows = await db.select().from(products);
  kurti = rows.find((p) => p.name === "Printed kurti")!.id;
  saree = rows.find((p) => p.name === "Butta saree")!.id;
  await db.update(products).set({ price: 1250 }).where(eq(products.id, kurti));
});

const order = (over: object = {}) => ({
  name: "Test Customer", phone: "90000 00001", address: "", note: "", items: [{ id: kurti, size: "L", qty: 2 }], ...over,
});

describe("orders", () => {
  it("takes the price from the database, not from the browser", async () => {
    const result = await placeOrder(db, order({ items: [{ id: kurti, size: "L", qty: 2, price: 1 }] }));
    expect(result.ok).toBe(true);
    const [saved] = await db.select().from(orders);
    expect(saved).toMatchObject({ total: 2500, fullyPriced: true, phone: "919000000001", status: "new" });
    const [line] = await db.select().from(orderItems);
    expect(line).toMatchObject({ name: "Printed kurti", size: "L", qty: 2, price: 1250 });
  });

  it("marks the total as open when a dress has no price", async () => {
    const result = await placeOrder(db, order({ phone: "9000000002", items: [{ id: saree, size: "", qty: 1 }] }));
    expect(result.ok).toBe(true);
    expect((await db.select().from(orders).where(eq(orders.phone, "919000000002")))[0]?.fullyPriced).toBe(false);
  });

  it("writes the WhatsApp message", async () => {
    await db.update(settings).set({ whatsapp: "919999999999" });
    const result = await placeOrder(db, order({ phone: "9000000003", address: "Test road" }));
    if (!result.ok || !result.whatsapp) throw new Error("expected a link");
    const text = decodeURIComponent(result.whatsapp);
    expect(text).toContain("https://wa.me/919999999999");
    expect(text).toContain(result.code);
    expect(text).toContain("Printed kurti, size L x 2 (₹2,500)");
    // The order's own status page: a random link, the same in the reply and in the message.
    expect(result.statusPath).toMatch(/^\/order\/[0-9a-f-]{36}$/);
    expect(text).toContain(`Order status: `);
    expect(text).toContain(result.statusPath);
    const [saved] = await db.select().from(orders).where(eq(orders.code, result.code));
    expect(`/order/${saved!.viewToken}`).toBe(result.statusPath);
  });

  it("saves a free-size dress without a size and says Free size, even when a size came with it", async () => {
    const result = await placeOrder(db, order({ phone: "9000000016", items: [{ id: saree, size: "S", qty: 1 }] }));
    if (!result.ok || !result.whatsapp) throw new Error("expected a link");
    expect(decodeURIComponent(result.whatsapp)).toContain("Butta saree, Free size x 1");
    const [saved] = await db.select().from(orders).where(eq(orders.code, result.code));
    expect((await db.select().from(orderItems).where(eq(orderItems.orderId, saved!.id)))[0]?.size).toBe("");
  });

  it.each([
    ["empty bag", { items: [] }],
    ["bad phone", { phone: "123" }],
    ["no name", { name: " " }],
    ["minus quantity", { items: [{ id: 1, size: "", qty: -3 }] }],
    ["unknown dress", { items: [{ id: 99999, size: "", qty: 1 }] }],
  ])("refuses: %s", async (_label, change) => {
    expect((await placeOrder(db, order({ phone: "9000000004", ...change }))).ok).toBe(false);
  });

  it("tries a new order code when the drawn one is taken, and still saves the order", async () => {
    await db.insert(orders).values({ code: "DC-TAKEN1", name: "Earlier", phone: "919000000030", total: 100, fullyPriced: true });
    const codes = ["DC-TAKEN1", "DC-TAKEN1", "DC-FRESH1"];
    const result = await placeOrder(db, order({ phone: "9000000031" }), null, () => codes.shift()!);
    expect(result).toMatchObject({ ok: true, code: "DC-FRESH1" });
    expect(await db.select().from(orders).where(eq(orders.phone, "919000000031"))).toHaveLength(1);
  });

  it("gives up kindly when every code it draws is taken: no order, no technical error", async () => {
    const result = await placeOrder(db, order({ phone: "9000000032" }), null, () => "DC-TAKEN1");
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/could not save your order/) });
    expect(await db.select().from(orders).where(eq(orders.phone, "919000000032"))).toHaveLength(0);
  });

  it("refuses a total too big for the database with a message, not a database error", async () => {
    const [dress] = await db.insert(products).values({ name: "Gold thread lehenga", price: 2_000_000_000 }).returning();
    expect(await placeOrder(db, order({ phone: "9000000033", items: [{ id: dress!.id, size: "", qty: 2 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/too big/) });
    expect(await db.select().from(orders).where(eq(orders.phone, "919000000033"))).toHaveLength(0);
  });

  it("saves no order when the shop's settings are missing, and says so instead", async () => {
    const bare = await openLocal();
    await seedIfEmpty(bare);
    const [dress] = await bare.select().from(products).limit(1);
    await bare.delete(settings);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await placeOrder(bare, order({ items: [{ id: dress!.id, size: dress!.sizes[0] ?? "", qty: 1 }] }));
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/paused/) });
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/settings row is missing/));
    log.mockRestore();
    expect(await bare.select().from(orders)).toHaveLength(0);
  });

  it("refuses an order with a wrong phone number, saying how to write it", async () => {
    expect(await placeOrder(db, order({ phone: "91 987654321" }))).toEqual({ ok: false, error: PHONE_HELP });
    expect(await placeOrder(db, order({ phone: "1234567890" }))).toEqual({ ok: false, error: PHONE_HELP });
  });

  it("refuses a missing size and a sold out dress", async () => {
    expect(await placeOrder(db, order({ items: [{ id: kurti, size: "", qty: 1 }] }))).toMatchObject({ ok: false, error: expect.stringMatching(/size/) });
    await db.update(products).set({ inStock: false }).where(eq(products.id, saree));
    expect(await placeOrder(db, order({ items: [{ id: saree, size: "", qty: 1 }] }))).toMatchObject({ ok: false, error: expect.stringMatching(/sold out/) });
  });

  it("stops a flood from one phone number", async () => {
    const input = order({ phone: "9000000005" });
    for (let i = 0; i < 5; i++) expect((await placeOrder(db, input)).ok).toBe(true);
    expect((await placeOrder(db, input)).ok).toBe(false);
  });

  it("uses today's offer price and a sold-out size, and never sells hidden dresses", async () => {
    const [dress] = await db.insert(products).values({ name: "Offer kurti", price: 1000, mrp: 1500, offerPrice: 800, sizes: ["M", "L"], soldOutSizes: ["L"] }).returning();
    const ok = await placeOrder(db, order({ phone: "9000000006", items: [{ id: dress!.id, size: "M", qty: 2, price: 1 }] }));
    expect(ok.ok).toBe(true);
    const [saved] = await db.select().from(orders).where(eq(orders.phone, "919000000006"));
    expect(saved).toMatchObject({ total: 1600, fullyPriced: true });

    expect(await placeOrder(db, order({ phone: "9000000007", items: [{ id: dress!.id, size: "L", qty: 1 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/sold out/) });

    await db.update(products).set({ hidden: true }).where(eq(products.id, dress!.id));
    expect(await placeOrder(db, order({ phone: "9000000007", items: [{ id: dress!.id, size: "M", qty: 1 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/no longer sold/) });
  });

  it("refuses ids from the old built-in dresses", async () => {
    expect(await placeOrder(db, order({ phone: "9000000007", items: [{ id: -1, size: "M", qty: 1 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/no longer sold/) });
  });

  it("joins the same dress and size on several lines before checking and pricing", async () => {
    const [dress] = await db.insert(products).values({ name: "Twin kurti", price: 500, sizes: ["M", "L"] }).returning();
    const result = await placeOrder(db, order({ phone: "9000000010", items: [
      { id: dress!.id, size: "M", qty: 2 }, { id: dress!.id, size: "M", qty: 1 }, { id: dress!.id, size: "L", qty: 1 },
    ] }));
    expect(result.ok).toBe(true);
    const [saved] = await db.select().from(orders).where(eq(orders.phone, "919000000010"));
    expect(saved).toMatchObject({ total: 2000 });
    const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, saved!.id));
    expect(lines.map((l) => [l.size, l.qty]).sort()).toEqual([["L", 1], ["M", 3]]);
  });

  it("refuses more than the pieces cap, even split over duplicate lines", async () => {
    const [dress] = await db.insert(products).values({ name: "Bulk kurti", price: 500, sizes: ["M"] }).returning();
    const twenty = { id: dress!.id, size: "M", qty: 20 };
    expect(await placeOrder(db, order({ phone: "9000000011", items: [twenty, twenty] })))
      .toMatchObject({ ok: false, error: BAG_FULL });
    const thirtyLines = Array.from({ length: 30 }, () => twenty);
    expect((await placeOrder(db, order({ phone: "9000000011", items: thirtyLines }))).ok).toBe(false);
    expect((await placeOrder(db, order({ phone: "9000000011", items: [twenty] }))).ok).toBe(true);
  });

  it("answers a bag of 31 different dresses with the friendly bag-full message, never a technical one", async () => {
    const made = await db.insert(products).values(Array.from({ length: 31 }, (_, i) => ({ name: `Line dress ${i}`, price: 300 }))).returning({ id: products.id });
    const items = made.map((p) => ({ id: p.id, size: "", qty: 1 }));
    expect(await placeOrder(db, order({ phone: "9000000015", items }))).toEqual({ ok: false, error: BAG_FULL });
    // A piece count past the cap on one line says the same.
    expect(await placeOrder(db, order({ phone: "9000000015", items: [{ ...items[0]!, qty: 21 }] }))).toEqual({ ok: false, error: BAG_FULL });
  });

  const stockOf = async (id: number) => (await db.select().from(products).where(eq(products.id, id)))[0]!;

  it("refuses more pieces than the counted stock has left", async () => {
    await db.update(settings).set({ whatsapp: "" });
    const [dress] = await db.insert(products).values({ name: "Counted kurti", price: 900, sizes: ["M", "L"], stock: { M: 5, L: 0 }, soldOutSizes: ["L"] }).returning();
    const id = dress!.id;
    expect(await placeOrder(db, order({ phone: "9000000012", items: [{ id, size: "M", qty: 6 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/Only 5 pieces of Counted kurti, size M are left. Lower/) });
    // Split over two lines it is still 6.
    expect((await placeOrder(db, order({ phone: "9000000012", items: [{ id, size: "M", qty: 3 }, { id, size: "M", qty: 3 }] }))).ok).toBe(false);
    expect((await placeOrder(db, order({ phone: "9000000012", items: [{ id, size: "M", qty: 5 }] }))).ok).toBe(true);
    // A free-size dress counts under "".
    const [saree] = await db.insert(products).values({ name: "Counted saree", price: 2000, stock: { "": 1 } }).returning();
    expect(await placeOrder(db, order({ phone: "9000000013", items: [{ id: saree!.id, size: "", qty: 2 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/Only 1 piece of Counted saree is left/) });
  });

  it("keeps an order's pieces the moment it is placed (more than 2 left)", async () => {
    await db.update(settings).set({ whatsapp: "919999999999" });
    const [dress] = await db.insert(products).values({ name: "Kept kurti", price: 900, sizes: ["M"], stock: { M: 5 } }).returning();
    const id = dress!.id;
    const first = await placeOrder(db, order({ phone: "9000000014", items: [{ id, size: "M", qty: 2 }] }));
    expect(first.ok).toBe(true);
    expect((await stockOf(id)).stock).toEqual({ M: 3 });
    const [saved] = await db.select().from(orders).where(eq(orders.phone, "919000000014"));
    expect(saved).toMatchObject({ status: "new", stockTaken: true });
    // The next shopper sees 3 left and may take them; the count never goes below what was kept.
    expect((await placeOrder(db, order({ phone: "9000000015", items: [{ id, size: "M", qty: 2 }] }))).ok).toBe(true);
    expect((await stockOf(id)).stock).toEqual({ M: 1 });
  });

  it("sends the last 2 pieces of a size to WhatsApp, for every shopper", async () => {
    await db.update(settings).set({ whatsapp: "919999999999" });
    const [dress] = await db.insert(products).values({ name: "Last kurti", price: 900, sizes: ["M", "L"], stock: { M: 1, L: 4 } }).returning();
    const id = dress!.id;
    // Two shoppers want the last M: neither gets a bag order, both are sent to WhatsApp.
    for (const phone of ["9000000016", "9000000017"]) {
      expect(await placeOrder(db, order({ phone, items: [{ id, size: "M", qty: 1 }] })))
        .toMatchObject({ ok: false, error: "Only 1 piece of Last kurti, size M is left. Ask us on WhatsApp and we will keep it for you." });
    }
    expect((await stockOf(id)).stock).toEqual({ M: 1, L: 4 });
    // L has 4: a bag order is fine, and once 2 are left the rest go to WhatsApp too.
    expect((await placeOrder(db, order({ phone: "9000000016", items: [{ id, size: "L", qty: 2 }] }))).ok).toBe(true);
    expect(await placeOrder(db, order({ phone: "9000000017", items: [{ id, size: "L", qty: 1 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/Only 2 pieces .* size L are left. Ask us on WhatsApp/) });
    // The shop tells the bag which sizes are down to their last pieces.
    expect(fewLeftOf(["M", "L"], (await stockOf(id)).stock)).toEqual({ M: 1, L: 2 });
  });

  it("without a WhatsApp number, the last piece is kept for the first order only", async () => {
    await db.update(settings).set({ whatsapp: "" });
    const [dress] = await db.insert(products).values({ name: "Solo kurti", price: 900, sizes: ["M"], stock: { M: 1 } }).returning();
    const id = dress!.id;
    expect((await placeOrder(db, order({ phone: "9000000018", items: [{ id, size: "M", qty: 1 }] }))).ok).toBe(true);
    expect(await stockOf(id)).toMatchObject({ stock: { M: 0 }, inStock: false, soldOutSizes: ["M"] });
    expect(await placeOrder(db, order({ phone: "9000000019", items: [{ id, size: "M", qty: 1 }] })))
      .toMatchObject({ ok: false, error: expect.stringMatching(/sold out/) });
    await db.update(settings).set({ whatsapp: "919999999999" });
  });

  it("returns the same order when the same checkout is sent again (idempotent retry)", async () => {
    const [dress] = await db.insert(products).values({ name: "Retry kurti", price: 800, sizes: ["M"], stock: { M: 10 } }).returning();
    const input = order({ phone: "9000000020", items: [{ id: dress!.id, size: "M", qty: 2 }], requestKey: "retry-key-0000000000000001" });
    const first = await placeOrder(db, input);
    const again = await placeOrder(db, input);
    if (!first.ok || !again.ok) throw new Error("expected both to succeed");
    expect(again.code).toBe(first.code);
    expect(again.whatsapp).toBe(first.whatsapp);
    expect(await db.select().from(orders).where(eq(orders.phone, "919000000020"))).toHaveLength(1);
    // The pieces were kept once, not twice.
    expect((await stockOf(dress!.id)).stock).toEqual({ M: 8 });

    // Two sends at the same moment still make one order.
    const both = await Promise.all([1, 2].map(() => placeOrder(db, { ...input, phone: "9000000021", requestKey: "retry-key-0000000000000002" })));
    expect(both.map((r) => r.ok && r.code)[0]).toBe(both.map((r) => r.ok && r.code)[1]);
    expect(await db.select().from(orders).where(eq(orders.phone, "919000000021"))).toHaveLength(1);
    expect((await stockOf(dress!.id)).stock).toEqual({ M: 6 });

    // A new checkout (new key) is a new order; someone else's key never shows them that order.
    const next = await placeOrder(db, { ...input, requestKey: "retry-key-0000000000000003" });
    expect(next.ok && next.code).not.toBe(first.code);
    expect(await placeOrder(db, { ...input, phone: "9000000022" })).toMatchObject({ ok: false, error: expect.stringMatching(/already sent/) });
  });

  it("adds the delivery charge from Shop details below the free-delivery total", async () => {
    const [dress] = await db.insert(products).values({ name: "Small kurti", price: 700 }).returning();
    await db.update(settings).set({ deliveryFee: 50, freeDeliveryFrom: 1000 });
    const result = await placeOrder(db, order({ phone: "9000000008", items: [{ id: dress!.id, size: "", qty: 1 }] }));
    const [saved] = await db.select().from(orders).where(eq(orders.phone, "919000000008"));
    expect(saved).toMatchObject({ total: 750, fullyPriced: true });
    if (result.ok && result.whatsapp) expect(decodeURIComponent(result.whatsapp)).toContain("Delivery: ₹50");
    await db.update(settings).set({ deliveryFee: 60, freeDeliveryFrom: 999 });
  });
});

describe("prices", () => {
  const dress = { price: 1000, mrp: 1500, offerPrice: 0, offerStarts: null, offerEnds: null };

  it("crosses out the MRP and runs an offer only on its days", () => {
    expect(priceToday(dress, null, "2026-12-22")).toEqual({ price: 1000, mrp: 1500 });
    const offer = { ...dress, offerPrice: 800, offerStarts: "2026-12-20", offerEnds: "2026-12-25" };
    expect(priceToday(offer, null, "2026-12-19")).toEqual({ price: 1000, mrp: 1500 });
    expect(priceToday(offer, null, "2026-12-25")).toEqual({ price: 800, mrp: 1500, offerEnds: "2026-12-25" });
    expect(priceToday(offer, null, "2026-12-26")).toEqual({ price: 1000, mrp: 1500 });
  });

  it("takes the lower of the dress offer and the collection offer, and crosses out the normal price", () => {
    const sale = { discountPercent: 30, discountStarts: null, discountEnds: "2026-12-31" };
    expect(priceToday({ ...dress, mrp: 0 }, sale, "2026-12-22")).toEqual({ price: 700, mrp: 1000, offerEnds: "2026-12-31" });
    expect(priceToday({ ...dress, offerPrice: 600 }, sale, "2026-12-22")).toEqual({ price: 600, mrp: 1500 });
    expect(priceToday({ ...dress, price: 0 }, sale, "2026-12-22")).toEqual({ price: 0, mrp: 0 });
  });

  it("works out delivery", () => {
    const rules = { deliveryFee: 60, freeDeliveryFrom: 999 };
    expect(deliveryFor(500, true, rules)).toBe(60);
    expect(deliveryFor(999, true, rules)).toBe(0);
    expect(deliveryFor(500, false, rules)).toBe(0);
    expect(deliveryFor(5000, true, { deliveryFee: 60, freeDeliveryFrom: 0 })).toBe(60);
    expect(deliveryFor(500, true, { deliveryFee: 0, freeDeliveryFrom: 999 })).toBe(0);
  });

  it("uses India's date", () => {
    // 20:00 UTC on 22 Dec is already 23 Dec in India.
    expect(todayInIndia(new Date("2026-12-22T20:00:00Z"))).toBe("2026-12-23");
  });
});

describe("built-in dresses", () => {
  it("are copied into the database once, with front, back and side photos", async () => {
    const fresh = await openLocal();
    await seedIfEmpty(fresh);
    expect(await importShowcase(fresh)).toBe(true);
    expect(await importShowcase(fresh)).toBe(false);
    const rows = await fresh.query.products.findMany({ with: { photos: true } });
    const copied = rows.filter((p) => SHOWCASE.some((s) => s.name === p.name));
    expect(copied).toHaveLength(SHOWCASE.length);
    expect(rows.filter((p) => p.isNew).map((p) => p.name).sort()).toEqual(SHOWCASE.filter((s) => s.isNew).map((s) => s.name).sort());
    const indigo = copied.find((p) => p.name === "Indigo Geometric")!;
    expect(indigo.photos.map((p) => p.position).sort()).toEqual([0, 1, 2]);
    expect(indigo).toMatchObject({ price: 799, mrp: 1299, soldOutSizes: ["XXL"] });
  }, 60_000);

  it("waits with a dress whose photo or collection is missing, warns, and finishes on a later run without copying twice", async () => {
    const fresh = await openLocal();
    await seedIfEmpty(fresh);
    const lines: string[] = [];
    const lost = "/hero/lavender-floral.webp";
    const { readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const read = (src: string) => readFile(path.join(process.cwd(), "public", src)).catch(() => null);
    // One photo file gone, and the Rayon collection deleted.
    await fresh.delete(collections).where(eq(collections.slug, "rayon"));
    expect(await importShowcase(fresh, { read: (src) => (src === lost ? Promise.resolve(null) : read(src)), log: (l) => lines.push(l) })).toBe(true);

    const names = async () => (await fresh.select({ name: products.name }).from(products)).map((p) => p.name);
    const rayonDresses = SHOWCASE.filter((s) => s.collection === "rayon").map((s) => s.name);
    expect(rayonDresses.length).toBeGreaterThan(0);
    for (const name of rayonDresses) expect(await names()).not.toContain(name);
    expect(lines.join("\n")).toContain(`photo ${lost} is missing`);
    expect(lines.join("\n")).toContain(`collection "rayon" does not exist`);
    expect((await fresh.select().from(settings))[0]!.showcaseImported).toBe(false);
    // No dress went in without its photos or collection.
    const copied = await fresh.query.products.findMany({ with: { photos: true }, where: (p, { inArray }) => inArray(p.name, SHOWCASE.map((s) => s.name)) });
    for (const p of copied) {
      expect(p.collectionId).not.toBeNull();
      // Every listed photo is there (a null slot is on purpose: that dress has no photo for that view).
      expect(p.photos.length).toBe(SHOWCASE.find((s) => s.name === p.name)!.photos.filter(Boolean).length);
    }

    // Put things back: the next run copies only the missing ones and marks it done.
    await fresh.insert(collections).values({ slug: "rayon", name: "Rayon" });
    lines.length = 0;
    expect(await importShowcase(fresh, { log: (l) => lines.push(l) })).toBe(true);
    expect(lines).toEqual([]);
    expect((await fresh.select().from(settings))[0]!.showcaseImported).toBe(true);
    const all = (await names()).filter((n) => SHOWCASE.some((s) => s.name === n));
    expect(all.sort()).toEqual(SHOWCASE.map((s) => s.name).sort());
  }, 60_000);

  it("copies the built-in varieties into their collections once", async () => {
    const fresh = await openLocal();
    await seedIfEmpty(fresh);
    expect(await importSubcategories(fresh)).toBe(true);
    expect(await importSubcategories(fresh)).toBe(false);
    const [kurtis] = await fresh.select().from(collections).where(eq(collections.slug, "kurtis"));
    const rows = await fresh.select().from(subcategories).where(eq(subcategories.collectionId, kurtis!.id));
    expect(rows.map((r) => r.name).sort()).toEqual(["Back Knot Kurthi", "Full Kurthi", "Short Kurthi"]);
  });
});
describe("photos", () => {
  it("refuses a file that is not a photo", async () => {
    await expect(storePhoto(db, new TextEncoder().encode("<script>"))).rejects.toThrow();
  });
});

describe("admin login token", () => {
  const secret = "s".repeat(32);
  it("accepts its own token only", () => {
    const token = createToken(secret, "password-one", 60);
    expect(isValidToken(token, secret, "password-one")).toBe(true);
    expect(isValidToken(token, secret, "password-two")).toBe(false);
    expect(isValidToken(token.replace(/^\d/, "9"), secret, "password-one")).toBe(false);
    expect(isValidToken(createToken(secret, "password-one", -1), secret, "password-one")).toBe(false);
    expect(isValidToken(undefined, secret, "password-one")).toBe(false);
  });
});

describe("formatting", () => {
  it("handles Indian phone numbers and rupees", () => {
    expect(cleanPhone("098765 43210")).toBe("919876543210");
    expect(cleanPhone("+91 98765-43210")).toBe("919876543210");
    expect(cleanPhone("12")).toBeNull();
  });

  it("takes every way of writing a right Indian mobile number", () => {
    for (const ok of ["9876543210", "98765 43210", "98765-43210", "098765 43210", "919876543210", "91 98765 43210", "+91 98765 43210", "+91-98765-43210", "0091 98765 43210", "(+91) 6123456789"]) {
      expect(cleanPhone(ok), ok).toBe(ok.includes("6123456789") ? "916123456789" : "919876543210");
    }
  });

  it("refuses wrong phone numbers", () => {
    for (const bad of [
      "", "abc", "98765 4321", // too short
      "98765 432100", // 11 digits
      "5876543210", "1234567890", "0123456789", // Indian mobiles start with 6 to 9
      "91 987654321", // 91 and only 9 digits
      "91 5876543210", "+91 5876543210", "+91 98765 432", // +91 with a bad mobile
      "+0 1234567890", "+12345", "+1234567890123456", // not E.164
      "98765x43210", "call 9876543210",
    ]) {
      expect(cleanPhone(bad), bad).toBeNull();
    }
  });

  it("takes a number from abroad written with + and the country code (E.164)", () => {
    expect(cleanPhone("+1 415 555 0123")).toBe("14155550123");
    expect(cleanPhone("+971 50 123 4567")).toBe("971501234567");
    expect(cleanPhone("0044 7700 900123")).toBe("447700900123");
    expect(canMessage("919876543210")).toBe(true);
    expect(canMessage("9198765432")).toBe(false);
    expect(canMessage("12345678901234567")).toBe(false);
    expect(rupees(102500)).toBe("₹1,02,500");
    expect(slugify("Party Wear!")).toBe("party-wear");
  });
});
