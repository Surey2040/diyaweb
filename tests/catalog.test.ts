import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { openLocal, type Db } from "@/db/client";
import { collections, orderItems, orders, products, reviews } from "@/db/schema";
import { seedIfEmpty } from "@/db/seed";
import { hasFullDetails } from "@/lib/quick-view";

vi.mock("server-only", () => ({}));

// The shop's queries use getDb(), which keeps its database on globalThis: give it a fresh one.
let db: Db;
beforeAll(async () => {
  db = await openLocal();
  await seedIfEmpty(db);
  (globalThis as unknown as { diyaDb?: Promise<Db> }).diyaDb = Promise.resolve(db);
});

const queries = () => import("@/lib/queries");

describe("what every shop page carries", () => {
  it("is a short slide per dress: no description, care, varieties or gallery, only the small cover", async () => {
    const { getShopProducts, toCatalogItem, toSlide } = await queries();
    const all = await getShopProducts();
    expect(all.length).toBeGreaterThan(0);
    const withDetails = all.find((p) => p.description && p.photos.length > 1) ?? all[0]!;
    const item = toCatalogItem(withDetails);
    const full = toSlide(withDetails);

    expect(item.details).toBeUndefined();
    expect(item.care).toBeUndefined();
    expect(item.subcategories).toBeUndefined();
    expect(item.image).toBeNull();
    expect(item.views?.length).toBeLessThanOrEqual(1);
    if (item.views?.[0]) expect(item.views[0].src).toContain("s=thumb");
    // What lists need stays.
    expect([item.productId, item.title, item.price, item.sizes, item.soldOut]).toEqual([full.productId, full.title, full.price, full.sizes, full.soldOut]);

    expect(hasFullDetails(item)).toBe(false);
    expect(hasFullDetails(full)).toBe(true);
    const size = (x: unknown) => JSON.stringify(x).length;
    expect(size(all.map((p) => toCatalogItem(p)))).toBeLessThan(size(all.map((p) => toSlide(p))));
  });

  it("gives the full dress from /api/dress/{id}, and nothing for a hidden, unknown or junk id", async () => {
    const { GET } = await import("@/app/api/dress/[id]/route");
    const ask = (id: string) => GET(new Request(`http://shop/api/dress/${id}`), { params: Promise.resolve({ id }) });
    const [shown, hidden] = await db.select({ id: products.id }).from(products).limit(2);
    await db.update(products).set({ hidden: true }).where(eq(products.id, hidden!.id));

    const ok = await ask(String(shown!.id));
    expect(ok.status).toBe(200);
    const slide = await ok.json();
    expect(slide.productId).toBe(shown!.id);
    expect(Array.isArray(slide.care)).toBe(true);

    for (const id of [String(hidden!.id), "999999", "abc", "-1", "1.5"]) expect((await ask(id)).status).toBe(404);
    await db.update(products).set({ hidden: false }).where(eq(products.id, hidden!.id));
  });

  it("orders a collection page: selling well first, Ask price after priced, sold out last", async () => {
    const { getCollectionSlides } = await queries();
    const [group] = await db.insert(collections).values({ slug: "rank-test", name: "Rank test", position: 99 }).returning();
    const add = (name: string, f: Partial<typeof products.$inferInsert>, day: number) =>
      ({ name, price: 500, sizes: ["M"], collectionId: group!.id, createdAt: new Date(Date.UTC(2026, 0, day)), ...f });
    const made = await db.insert(products).values([
      add("Sold out", { inStock: false }, 9),
      add("Ask price", { price: 0 }, 8),
      add("Plain", {}, 2),
      add("Best seller", {}, 1),
    ]).returning({ id: products.id, name: products.name });
    const best = made.find((p) => p.name === "Best seller")!;
    const [order] = await db.insert(orders).values({ code: "RANK1", name: "A", phone: "9000000000", total: 1000, fullyPriced: true }).returning();
    await db.insert(orderItems).values({ orderId: order!.id, productId: best.id, name: "Best seller", size: "M", qty: 2, price: 500 });
    // A cancelled order counts for nothing.
    const [gone] = await db.insert(orders).values({ code: "RANK2", name: "B", phone: "9000000001", total: 500, fullyPriced: true, status: "cancelled" }).returning();
    const plain = made.find((p) => p.name === "Plain")!;
    await db.insert(orderItems).values({ orderId: gone!.id, productId: plain.id, name: "Plain", size: "M", qty: 5, price: 500 });

    expect((await getCollectionSlides(group!.id)).map((s) => s.title)).toEqual(["Best seller", "Plain", "Ask price", "Sold out"]);
  });

  it("shows only the newest reviews on shop pages; admin sees them all", async () => {
    const { REVIEWS_SHOWN, getAllReviews, getReviews } = await queries();
    const before = (await getAllReviews()).length;
    const extra = REVIEWS_SHOWN + 3;
    await db.insert(reviews).values(
      Array.from({ length: extra }, (_, i) => ({ name: `Customer ${i}`, text: `Lovely ${i}`, createdAt: new Date(Date.UTC(2026, 0, 1 + i)) })),
    );
    const shown = await getReviews();
    expect(shown).toHaveLength(REVIEWS_SHOWN);
    expect(shown[0]!.name).toBe(`Customer ${extra - 1}`);
    expect(await getAllReviews()).toHaveLength(before + extra);
  });
});
