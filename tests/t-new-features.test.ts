import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { products, settings, stockAlerts } from "@/db/schema";
import { cleanPincode, deliveryToPincode, MAX_AREA_LINES, parseDeliveryAreas } from "@/lib/delivery-areas";
import { addViewed, cleanDetails, cleanViewed, hasDetails, MAX_VIEWED, NO_DETAILS } from "@/lib/device-memory";
import { ALERT_LIMITS, forgetOldAlerts, requestStockAlert } from "@/lib/stock-alerts";

describe("delivery areas: what the owner writes in admin", () => {
  it.each([
    ["", []],
    ["   \n\n  ", []],
    ["600 = 2 to 3 days", [{ starts: "600", text: "2 to 3 days" }]],
    ["600, 601 = 2 days", [{ starts: "600", text: "2 days" }, { starts: "601", text: "2 days" }]],
    ["600 601   602=1 day", [{ starts: "600", text: "1 day" }, { starts: "601", text: "1 day" }, { starts: "602", text: "1 day" }]],
    ["* = 5 to 8 days", [{ starts: "*", text: "5 to 8 days" }]],
    ["6 =   3   to 5   days  ", [{ starts: "6", text: "3 to 5 days" }]],
    ["600001 = same day", [{ starts: "600001", text: "same day" }]],
    ["600 = 2 days\r\n* = 6 days", [{ starts: "600", text: "2 days" }, { starts: "*", text: "6 days" }]],
    ["600 = a = b", [{ starts: "600", text: "a = b" }]],
  ])("reads %j", (raw, rules) => {
    expect(parseDeliveryAreas(raw)).toEqual({ ok: true, rules });
  });

  it.each([
    ["600 2 days", "line 1"],
    ["600 =", "line 1"],
    ["= 2 days", "line 1"],
    ["\n\nabc = 2 days", "line 3"],
    ["060 = 2 days", "not a pincode start"],
    ["6000011 = 2 days", "not a pincode start"],
    ["60-0 = 2 days", "not a pincode start"],
    ["600 = 2 days\n600 = 3 days", "already on another line"],
    ["* = 1\n* = 2", "already on another line"],
    [`600 = ${"x".repeat(61)}`, "60 letters"],
    [Array.from({ length: MAX_AREA_LINES + 1 }, (_, i) => `${i + 1} = 2 days`).join("\n"), `${MAX_AREA_LINES} lines`],
  ])("refuses %j with a clear message", (raw, words) => {
    const r = parseDeliveryAreas(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(words);
  });

  it("allows exactly the most lines", () => {
    expect(parseDeliveryAreas(Array.from({ length: MAX_AREA_LINES }, (_, i) => `${i + 1} = 2 days`).join("\n")).ok).toBe(true);
  });
});

describe("pincode check on the dress page", () => {
  const parsed = parseDeliveryAreas("600, 601 = 2 to 3 days\n6 = 3 to 5 days\n641 = 2 days\n* = 5 to 8 days");
  const rules = parsed.ok ? parsed.rules : [];
  const onlyTn = (() => { const p = parseDeliveryAreas("6 = 3 days"); return p.ok ? p.rules : []; })();
  it.each([
    ["600001", { kind: "yes", text: "2 to 3 days" }],
    ["601204", { kind: "yes", text: "2 to 3 days" }],
    ["641001", { kind: "yes", text: "2 days" }], // longer beginning beats "6"
    ["625001", { kind: "yes", text: "3 to 5 days" }],
    ["110001", { kind: "yes", text: "5 to 8 days" }], // everywhere else
    ["600 001", { kind: "yes", text: "2 to 3 days" }], // typed with a space
    ["60001", { kind: "bad" }],
    ["6000011", { kind: "bad" }],
    ["012345", { kind: "bad" }],
    ["abcdef", { kind: "bad" }],
    ["", { kind: "bad" }],
  ])("%s", (pin, want) => {
    expect(deliveryToPincode(rules, pin)).toEqual(want);
  });
  it("the order of the lines does not matter", () => {
    const p = parseDeliveryAreas("* = far\n6 = near\n600 = here");
    if (!p.ok) throw new Error(p.error);
    expect(deliveryToPincode(p.rules, "600001")).toEqual({ kind: "yes", text: "here" });
    expect(deliveryToPincode(p.rules, "620001")).toEqual({ kind: "yes", text: "near" });
    expect(deliveryToPincode(p.rules, "500001")).toEqual({ kind: "yes", text: "far" });
  });
  it.each([["600001", "yes"], ["110001", "no"]])("with no * line, %s is %s", (pin, kind) => {
    expect(deliveryToPincode(onlyTn, pin).kind).toBe(kind);
  });
  it("no rules: nowhere", () => expect(deliveryToPincode([], "600001")).toEqual({ kind: "no" }));
  it.each([["600001", "600001"], [" 600 001 ", "600001"], ["000001", null], ["60000", null], ["6000a1", null]])("cleanPincode(%j)", (raw, want) => {
    expect(cleanPincode(raw)).toBe(want);
  });
});

describe("recently viewed (kept in the browser)", () => {
  it.each([
    [null, []],
    ["12", []],
    [{ a: 1 }, []],
    [[3, 2, 1], [3, 2, 1]],
    [[3, 3, 2, 3], [3, 2]],
    [[0, -1, 1.5, "4", null, 5], [5]],
    [[2 ** 31, 7], [7]],
    [Array.from({ length: 30 }, (_, i) => i + 1), Array.from({ length: MAX_VIEWED }, (_, i) => i + 1)],
  ])("cleanViewed(%j)", (raw, want) => {
    expect(cleanViewed(raw)).toEqual(want);
  });
  it.each([
    [[], 5, [5]],
    [[1, 2, 3], 4, [4, 1, 2, 3]],
    [[1, 2, 3], 3, [3, 1, 2]],
    [[1, 2, 3], 1, [1, 2, 3]],
  ])("addViewed(%j, %d)", (list, id, want) => {
    expect(addViewed(list, id)).toEqual(want);
  });
  it("keeps only the newest when full", () => {
    const full = Array.from({ length: MAX_VIEWED }, (_, i) => i + 1);
    const next = addViewed(full, 99);
    expect(next).toHaveLength(MAX_VIEWED);
    expect(next[0]).toBe(99);
    expect(next).not.toContain(MAX_VIEWED);
  });
});

describe("saved order details (kept in the browser)", () => {
  it.each([
    [null, NO_DETAILS],
    ["x", NO_DETAILS],
    [[], NO_DETAILS],
    [{ name: "Priya", phone: "98765 43210", address: "12 Street" }, { name: "Priya", phone: "98765 43210", address: "12 Street" }],
    [{ name: "  Priya  " }, { name: "Priya", phone: "", address: "" }],
    [{ name: 5, phone: ["1"], address: null }, NO_DETAILS],
    [{ name: "a".repeat(200), phone: "9".repeat(50), address: "b".repeat(900) }, { name: "a".repeat(80), phone: "9".repeat(30), address: "b".repeat(400) }],
    [{ name: "Priya", extra: "dropped" }, { name: "Priya", phone: "", address: "" }],
  ])("cleanDetails(%j)", (raw, want) => {
    expect(cleanDetails(raw)).toEqual(want);
  });
  it.each([[NO_DETAILS, false], [{ name: "P", phone: "", address: "" }, true], [{ name: "", phone: "", address: "x" }, true]])("hasDetails(%j) -> %s", (d, want) => {
    expect(hasDetails(d)).toBe(want);
  });
});

describe("notify me when back (server rules)", () => {
  let db: Db;
  const ids: Record<string, number> = {};
  let phoneNo = 9100000000;
  const phone = () => String(++phoneNo);
  beforeAll(async () => {
    db = await openLocal();
    await db.insert(settings).values({});
    const add = async (name: string, over: Partial<typeof products.$inferInsert>) =>
      (ids[name] = (await db.insert(products).values({ name, price: 500, sizes: ["S", "M", "L"], ...over }).returning({ id: products.id }))[0]!.id);
    await add("sizeOut", { soldOutSizes: ["L"] });
    await add("allOut", { inStock: false });
    await add("saree", { sizes: [], inStock: false });
    await add("sareeIn", { sizes: [] });
    await add("hidden", { hidden: true, inStock: false });
  });
  const ask = (over: object, ip: string | null = null) => requestStockAlert(db, { productId: ids.sizeOut, size: "L", phone: phone(), ...over }, ip);

  it("saves an ask for a sold-out size", async () => {
    const p = phone();
    expect(await ask({ phone: p })).toEqual({ ok: true });
    const [row] = await db.select().from(stockAlerts).where(eq(stockAlerts.phone, `91${p}`));
    expect(row).toMatchObject({ productId: ids.sizeOut, size: "L", done: false });
  });
  it("a whole sold-out dress, with no size", async () => expect(await ask({ productId: ids.allOut, size: "" })).toEqual({ ok: true }));
  it("a whole sold-out dress, with a size", async () => expect(await ask({ productId: ids.allOut, size: "M" })).toEqual({ ok: true }));
  it("a free-size saree drops any size sent", async () => {
    const p = phone();
    expect(await ask({ productId: ids.saree, size: "XL", phone: p })).toEqual({ ok: true });
    expect((await db.select().from(stockAlerts).where(eq(stockAlerts.phone, `91${p}`)))[0]!.size).toBe("");
  });

  it.each([
    ["a size in stock", { size: "M" }, "in stock now"],
    ["no size on a dress in stock", { size: "" }, "sold-out size"],
    ["a size the dress lacks", { size: "XXL" }, "one of this dress"],
    ["a saree in stock", { productId: -1, size: "" }, ""],
    ["a hidden dress", { productIdKey: "hidden" }, "no longer"],
    ["a dress that does not exist", { productId: 999999 }, "no longer"],
    ["a bad phone", { phone: "123" }, "10 digit"],
    ["no phone", { phone: "" }, "10 digit"],
    ["id 0", { productId: 0 }, ""],
    ["id as text", { productId: "5" }, ""],
    ["a size of 21 letters", { size: "M".repeat(21) }, ""],
  ])("refuses %s", async (_l, over, words) => {
    const o: Record<string, unknown> = { ...over };
    if (o.productId === -1) o.productId = ids.sareeIn;
    if (o.productIdKey) { o.productId = ids[o.productIdKey as string]; delete o.productIdKey; }
    const r = await ask(o);
    expect(r.ok).toBe(false);
    if (!r.ok && words) expect(r.error).toContain(words);
  });

  it("asking twice keeps one row, and opens a told one again", async () => {
    const p = phone();
    await ask({ phone: p });
    await db.update(stockAlerts).set({ done: true }).where(eq(stockAlerts.phone, `91${p}`));
    expect(await ask({ phone: p })).toEqual({ ok: true });
    const rows = await db.select().from(stockAlerts).where(eq(stockAlerts.phone, `91${p}`));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.done).toBe(false);
  });

  it("limits one phone in an hour", async () => {
    const p = phone();
    const db2 = await openLocal();
    const [d] = await db2.insert(products).values({ name: "x", sizes: ["S"], inStock: false }).returning({ id: products.id });
    const sizes = Array.from({ length: ALERT_LIMITS.perPhone + 1 }, (_, i) => `S${i}`);
    await db2.update(products).set({ sizes }).where(eq(products.id, d!.id));
    for (let i = 0; i < ALERT_LIMITS.perPhone; i++) expect((await requestStockAlert(db2, { productId: d!.id, size: sizes[i], phone: p })).ok).toBe(true);
    expect((await requestStockAlert(db2, { productId: d!.id, size: sizes[ALERT_LIMITS.perPhone], phone: p })).ok).toBe(false);
  });

  it("limits one IP in an hour, even with new numbers", async () => {
    const db2 = await openLocal();
    const [d] = await db2.insert(products).values({ name: "x", sizes: [], inStock: false }).returning({ id: products.id });
    for (let i = 0; i < ALERT_LIMITS.perIp; i++) expect((await requestStockAlert(db2, { productId: d!.id, phone: phone() }, "9.9.9.9")).ok).toBe(true);
    expect((await requestStockAlert(db2, { productId: d!.id, phone: phone() }, "9.9.9.9")).ok).toBe(false);
    expect((await requestStockAlert(db2, { productId: d!.id, phone: phone() }, "8.8.8.8")).ok).toBe(true);
  });

  it("forgets told asks after 60 days and any ask after 180", async () => {
    const db2 = await openLocal();
    const [d] = await db2.insert(products).values({ name: "x", sizes: [], inStock: false }).returning({ id: products.id });
    const day = 24 * 60 * 60 * 1000;
    const at = (days: number) => new Date(Date.now() - days * day);
    await db2.insert(stockAlerts).values([
      { productId: d!.id, phone: "1", done: true, createdAt: at(61) },
      { productId: d!.id, phone: "2", done: true, createdAt: at(59) },
      { productId: d!.id, phone: "3", done: false, createdAt: at(179) },
      { productId: d!.id, phone: "4", done: false, createdAt: at(181) },
    ]);
    await forgetOldAlerts(db2);
    expect((await db2.select().from(stockAlerts)).map((r) => r.phone).sort()).toEqual(["2", "3"]);
  });

  it("a deleted dress takes its asks with it", async () => {
    const db2 = await openLocal();
    const [d] = await db2.insert(products).values({ name: "x", sizes: [], inStock: false }).returning({ id: products.id });
    await requestStockAlert(db2, { productId: d!.id, phone: phone() });
    await db2.delete(products).where(eq(products.id, d!.id));
    expect(await db2.select().from(stockAlerts)).toHaveLength(0);
  });
});
