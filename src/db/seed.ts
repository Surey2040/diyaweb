import { eq, inArray } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Db } from "./client";
import { collections, gallery, productPhotos, products, settings } from "./schema";
import { storePhoto } from "@/lib/photos";

const ALL = ["S", "M", "L", "XL"];
const KIDS = ["2Y", "4Y", "6Y"];

/** Sample dresses, so the shop is not blank on the first run. Delete them from the admin panel. */
const SAMPLES: [name: string, photo: string, collection: string, sizes: string[], place: "new" | "best" | "catalogue"][] = [
  ["Printed kurti", "mustard", "kurtis", ALL, "new"],
  ["Satin gown", "teal", "rayon", ALL, "new"],
  ["Soft silk saree", "maroon", "raw-silks", [], "new"],
  ["Butta saree", "green", "raw-silks", [], "best"],
  ["Plain silk kurti", "indigo", "raw-silks", ALL, "best"],
  ["Kids frock", "sky", "cotton", KIDS, "best"],
  ["Draped gown", "coral", "rayon", ALL, "catalogue"],
  ["Printed saree", "maroon", "raw-silks", [], "catalogue"],
  ["Plum lehenga", "plum", "co-ord-set", ALL, "catalogue"],
  ["Satin kurti", "mustard", "kurtis", ALL, "catalogue"],
  ["Anarkali", "rose", "co-ord-set", ALL, "catalogue"],
  ["Pink lehenga", "pink", "cotton", ALL, "catalogue"],
];

/** Shop categories, in the order they show on the home page. */
export const COLLECTIONS = [
  { slug: "kurtis", name: "Kurtis" },
  { slug: "raw-silks", name: "Raw Silks" },
  { slug: "rayon", name: "Rayon" },
  { slug: "co-ord-set", name: "Co-ord Set" },
  { slug: "cotton", name: "Cotton" },
];

const LEGACY_TO_CANONICAL: Record<string, string> = {
  "short-kurthi": "kurtis",
  "short-kurthi-back-knot": "co-ord-set",
  "raw-silk-top": "raw-silks",
  "raw-silk-set": "raw-silks",
  "rayon-top": "rayon",
  "cotton": "cotton",
};

/** One-time safe migration for existing databases that still carry the initial 6 legacy slugs. */
export async function syncLegacyCollections(db: Db): Promise<void> {
  const existing = await db.select().from(collections);
  const hasLegacy = existing.some((c) => c.slug in LEGACY_TO_CANONICAL && c.slug !== "cotton");
  if (!hasLegacy) return;

  await db.transaction(async (tx) => {
    const bySlug = new Map(existing.map((c) => [c.slug, c]));
    const targetIds: Record<string, number> = {};

    for (let pos = 0; pos < COLLECTIONS.length; pos++) {
      const target = COLLECTIONS[pos]!;
      const cur = bySlug.get(target.slug);
      if (cur) {
        targetIds[target.slug] = cur.id;
        await tx.update(collections).set({ name: target.name, position: pos }).where(eq(collections.id, cur.id));
      } else {
        const [inserted] = await tx
          .insert(collections)
          .values({ slug: target.slug, name: target.name, position: pos })
          .returning({ id: collections.id });
        targetIds[target.slug] = inserted!.id;
      }
    }

    const removeIds: number[] = [];
    for (const c of existing) {
      const mapped = LEGACY_TO_CANONICAL[c.slug];
      if (!mapped || c.slug === mapped) continue;
      const newId = targetIds[mapped];
      if (newId) {
        await tx.update(products).set({ collectionId: newId }).where(eq(products.collectionId, c.id));
      }
      removeIds.push(c.id);
    }

    if (removeIds.length) {
      await tx.delete(collections).where(inArray(collections.id, removeIds));
    }
  });
}

export async function seedIfEmpty(db: Db): Promise<boolean> {
  if ((await db.select({ id: settings.id }).from(settings)).length > 0) return false;

  await db.transaction(async (tx) => {
    const photo: Record<string, string> = {};
    for (const name of ["maroon", "green", "mustard", "indigo", "teal", "coral", "rose", "sky", "plum", "pink"]) {
      photo[name] = await storePhoto(tx, await readFile(path.join(process.cwd(), "seed", "images", `${name}.jpg`)));
    }

    const groups = await tx
      .insert(collections)
      .values(COLLECTIONS.map((c, position) => ({ ...c, position })))
      .returning();

    for (const [name, file, slug, sizes, place] of SAMPLES) {
      const [row] = await tx
        .insert(products)
        .values({
          name, sizes,
          collectionId: groups.find((g) => g.slug === slug)?.id,
          isNew: place === "new", isBest: place === "best", inCatalogue: place === "catalogue",
        })
        .returning({ id: products.id });
      await tx.insert(productPhotos).values({ productId: row!.id, imageId: photo[file]! });
    }

    const place = (where: "landing" | "instagram", names: string[]) =>
      names.map((n, position) => ({ place: where, imageId: photo[n]!, position }));
    await tx.insert(gallery).values([
      ...place("landing", ["rose", "sky", "teal", "maroon", "mustard"]),
      ...place("instagram", ["plum", "indigo", "rose", "coral", "pink", "mustard"]),
    ]);
    await tx.insert(settings).values({ id: 1 });
  });
  return true;
}
