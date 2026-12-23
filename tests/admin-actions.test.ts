import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db/client";

/* The admin actions, run as the owner against an in-memory database (no login, no page cache, no redirect). */
const holder: { db?: Db } = {};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ requireAdmin: async () => {}, endSession: async () => {}, tryLogin: async () => ({ ok: true }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));
vi.mock("@/db/client", async (original) => ({ ...(await original<typeof import("@/db/client")>()), getDb: async () => holder.db! }));

const { openLocal } = await import("@/db/client");
const { collections, images, orders, products, settings } = await import("@/db/schema");
const actions = await import("@/app/admin/actions");

let photo: string;
beforeAll(async () => {
  holder.db = await openLocal();
  await holder.db.insert(settings).values({});
  const [img] = await holder.db.insert(images).values({ full: Buffer.from("x"), thumb: Buffer.from("x") }).returning({ id: images.id });
  photo = img!.id;
});

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return f;
};
const dress = (over: Record<string, string> = {}) => form({ id: "", name: "Test kurti", price: "500", sizes: "M", collectionId: "", photo_front: photo, inStock: "on", ...over });

describe("admin forms naming something that is gone", () => {
  it("say a deleted collection is gone instead of failing with a database error", async () => {
    const [c] = await holder.db!.insert(collections).values({ slug: "gone", name: "Gone" }).returning({ id: collections.id });
    await holder.db!.delete(collections);
    const result = await actions.saveProduct({}, dress({ collectionId: String(c!.id) }));
    expect(result.error).toMatch(/collection was deleted/);
  });

  it("say a deleted photo is gone", async () => {
    const result = await actions.saveProduct({}, dress({ photo_front: "00000000-0000-4000-8000-000000000000" }));
    expect(result.error).toMatch(/photo you picked is no longer there/);
    expect((await actions.saveGallery({}, form({ place: "instagram", photos: "00000000-0000-4000-8000-000000000000" }))).error).toMatch(/no longer there/);
    expect((await actions.saveCollection({}, form({ id: "", name: "New", position: "0", photos: "00000000-0000-4000-8000-000000000000" }))).error).toMatch(/no longer there/);
  });

  it("say a variety's collection is gone", async () => {
    expect((await actions.saveVariety({}, form({ id: "", collectionId: "99999", name: "Short Kurthi" }))).error).toMatch(/collection was deleted/);
  });

  it("still save a right form", async () => {
    await expect(actions.saveProduct({}, dress())).rejects.toThrow("redirect /admin/dresses");
    expect(await holder.db!.select().from(products)).toHaveLength(1);
  });
});

describe("admin buttons sent with wrong values", () => {
  it("do nothing instead of a 500", async () => {
    for (const run of [actions.deleteProduct, actions.toggleStock, actions.moveArrival, actions.setArrival, actions.deleteCollection, actions.deleteVariety, actions.deleteReview]) {
      await expect(run(form({ id: "abc", inStock: "maybe", dir: "sideways", on: "?" }))).resolves.toBeUndefined();
    }
    expect(await actions.setOrderStatus(form({ id: "1", status: "lost" }))).toEqual({ error: "Refresh the page and try again." });
    expect((await actions.saveGallery({}, form({ place: "landing" }))).error).toMatch(/Refresh/);
    expect(await holder.db!.select().from(orders)).toHaveLength(0);
  });
});
