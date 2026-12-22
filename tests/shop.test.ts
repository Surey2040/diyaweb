import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { orderItems, orders, products, settings } from "@/db/schema";
import { seedIfEmpty } from "@/db/seed";
import { cleanPhone, rupees, slugify } from "@/lib/format";
import { placeOrder } from "@/lib/orders";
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

  it("saves showcase catalog orders using server catalog prices and enforces sizes", async () => {
    const okResult = await placeOrder(db, order({ phone: "9000000006", items: [{ id: -1, size: "M", qty: 2, price: 1 }] }));
    expect(okResult.ok).toBe(true);
    const savedOrders = await db.select().from(orders).where(eq(orders.phone, "919000000006"));
    expect(savedOrders[0]).toMatchObject({ total: 1598, fullyPriced: true });

    const missingSize = await placeOrder(db, order({ phone: "9000000007", items: [{ id: -1, size: "", qty: 1 }] }));
    expect(missingSize).toMatchObject({ ok: false, error: expect.stringMatching(/size/) });

    const soldOutSize = await placeOrder(db, order({ phone: "9000000007", items: [{ id: -1, size: "XXL", qty: 1 }] }));
    expect(soldOutSize).toMatchObject({ ok: false, error: expect.stringMatching(/size/) });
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
    expect(rupees(102500)).toBe("₹1,02,500");
    expect(slugify("Party Wear!")).toBe("party-wear");
  });
});
