import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, describe, expect, it } from "vitest";
import { openLocal } from "@/db/client";
import { collections, gallery, images, orderItems, orders, productPhotos, products, settings } from "@/db/schema";

const rows = async (db: { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }> }, q: ReturnType<typeof sql>) => (await db.execute(q)).rows;

/** The migrations folder as it was before the invariants migration (0011): an "existing" database is built with it. */
const before = mkdtempSync(join(tmpdir(), "diya-migrations-"));
cpSync("drizzle", before, { recursive: true });
const journalPath = join(before, "meta", "_journal.json");
const journal = JSON.parse(readFileSync(journalPath, "utf8")) as { entries: { idx: number; tag: string }[] };
const invariants = journal.entries.find((e) => e.tag.endsWith("db_invariants"))!;
writeFileSync(journalPath, JSON.stringify({ ...journal, entries: journal.entries.filter((e) => e.idx < invariants.idx) }));
afterAll(() => rmSync(before, { recursive: true, force: true }));

describe("database rules (migration 0011)", () => {
  it("puts right the data of a database already in use, then adds the rules", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: before });

    const [img] = await db.insert(images).values({ full: Buffer.from("x"), thumb: Buffer.from("x") }).returning({ id: images.id });
    // Plain SQL: the schema in code has columns (like colour_name) that this older database does not have yet.
    const [dress] = (await db.execute<{ id: number }>(sql`insert into products (name) values ('Old dress') returning id`)).rows;
    await db.insert(productPhotos).values([0, 0, 1].map((position) => ({ productId: dress!.id, imageId: img!.id, position })));
    await db.insert(gallery).values([3, 3, 7].map((position) => ({ place: "instagram" as const, imageId: img!.id, position })));
    await db.insert(collections).values({ slug: "x", name: "X", discountPercent: 150 });
    await db.execute(sql`insert into settings (delivery_fee) values (-5) on conflict do nothing`);
    await db.update(settings).set({ deliveryFee: -5 });

    await migrate(db, { migrationsFolder: "drizzle" });

    expect(await rows(db, sql`select position from product_photos order by position`)).toEqual([{ position: 0 }, { position: 1 }]);
    expect(await rows(db, sql`select position from gallery order by position`)).toEqual([{ position: 0 }, { position: 1 }, { position: 2 }]);
    expect(await rows(db, sql`select discount_percent from collections`)).toEqual([{ discount_percent: 100 }]);
    expect(await rows(db, sql`select delivery_fee from settings`)).toEqual([{ delivery_fee: 0 }]);
    await client.close();
  });

  it("refuses data that breaks the rules on a fresh database", async () => {
    const db = await openLocal();
    await db.insert(settings).values({});
    const [img] = await db.insert(images).values({ full: Buffer.from("x"), thumb: Buffer.from("x") }).returning({ id: images.id });
    const [dress] = await db.insert(products).values({ name: "New dress" }).returning({ id: products.id });
    await db.insert(productPhotos).values({ productId: dress!.id, imageId: img!.id, position: 0 });

    const refused = (p: Promise<unknown>) => expect(p).rejects.toThrow();
    await refused(db.insert(productPhotos).values({ productId: dress!.id, imageId: img!.id, position: 0 }));
    await refused(db.insert(productPhotos).values({ productId: dress!.id, imageId: img!.id, position: -1 }));
    await db.insert(gallery).values({ place: "instagram", imageId: img!.id, position: 0 });
    await refused(db.insert(gallery).values({ place: "instagram", imageId: img!.id, position: 0 }));
    await refused(db.insert(collections).values({ slug: "y", name: "Y", discountPercent: 101 }));
    await refused(db.insert(collections).values({ slug: "z", name: "Z", discountPercent: -1 }));
    await refused(db.update(settings).set({ deliveryFee: -1 }));
    await refused(db.update(settings).set({ freeDeliveryFrom: -1 }));
    await refused(db.update(products).set({ stock: { M: -1 } }));
    await refused(db.update(products).set({ price: -1 }));
    await refused(db.insert(orders).values({ code: "DC-NEG", name: "A", phone: "919876543210", total: -1, fullyPriced: true }));
    const [order] = await db.insert(orders).values({ code: "DC-OK", name: "A", phone: "919876543210", total: 0, fullyPriced: true }).returning({ id: orders.id });
    await refused(db.insert(orderItems).values({ orderId: order!.id, name: "x", qty: 1, price: -1 }));
  });
});
