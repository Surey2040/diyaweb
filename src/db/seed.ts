import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Db } from "./client";
import { collections, gallery, productPhotos, products, settings, subcategories } from "./schema";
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

/** What the legacy merge did, line by line: `moved` and `removed` happened; `kept` lists what could not merge. */
export type LegacyMergeSummary = { moved: string[]; kept: string[]; removed: string[] };

/**
 * Merges the first six collection slugs (from before the current five) into the current ones, ONCE per database:
 * a flag in settings stops it from ever running again, so a collection the owner names "Short Kurthi" later is safe.
 *
 * Nothing is dropped silently. For each old collection, into its new one:
 * - dresses move;
 * - varieties move (a variety with the same slug already there keeps its own photo and banner, and takes the old
 *   one's only where its own are empty); the dresses' variety tags stay the same, so they still match;
 * - photo, banner, banner line and offer are taken only where the new collection has none; where both have one,
 *   the new collection's stays and the log says so;
 * - existing collections keep their name and place; a new one made here goes to the end.
 * Then the old collection is deleted, and the log lists what moved, what was kept and what was deleted.
 */
export async function syncLegacyCollections(
  db: Db,
  log: (line: string) => void = (line) => console.info(`[legacy collections] ${line}`),
): Promise<LegacyMergeSummary | null> {
  const [shop] = await db.select({ done: settings.legacyCollectionsMerged }).from(settings);
  if (!shop || shop.done) return null;

  const summary: LegacyMergeSummary = { moved: [], kept: [], removed: [] };
  await db.transaction(async (tx) => {
    const existing = await tx.select().from(collections);
    const legacy = existing.filter((c) => LEGACY_TO_CANONICAL[c.slug] && LEGACY_TO_CANONICAL[c.slug] !== c.slug);
    const bySlug = new Map(existing.map((c) => [c.slug, c]));
    let endPosition = Math.max(-1, ...existing.map((c) => c.position)) + 1;

    for (const old of legacy) {
      const targetSlug = LEGACY_TO_CANONICAL[old.slug]!;
      let target = bySlug.get(targetSlug);
      if (!target) {
        const name = COLLECTIONS.find((c) => c.slug === targetSlug)?.name ?? targetSlug;
        [target] = await tx.insert(collections).values({ slug: targetSlug, name, position: endPosition++ }).returning();
        bySlug.set(targetSlug, target!);
        summary.moved.push(`Made the collection ${name}, for ${old.name}.`);
      }
      const into = target!;

      const dresses = await tx.update(products).set({ collectionId: into.id }).where(eq(products.collectionId, old.id)).returning({ id: products.id });
      if (dresses.length) summary.moved.push(`${dresses.length} dress(es) from ${old.name} to ${into.name}.`);

      const theirs = await tx.select().from(subcategories).where(eq(subcategories.collectionId, into.id));
      let nextVariety = Math.max(-1, ...theirs.map((s) => s.position)) + 1;
      for (const v of await tx.select().from(subcategories).where(eq(subcategories.collectionId, old.id))) {
        const same = theirs.find((s) => s.slug === v.slug);
        if (!same) {
          await tx.update(subcategories).set({ collectionId: into.id, position: nextVariety++ }).where(eq(subcategories.id, v.id));
          theirs.push({ ...v, collectionId: into.id });
          summary.moved.push(`Variety ${v.name} from ${old.name} to ${into.name}.`);
          continue;
        }
        const fill: Partial<typeof subcategories.$inferInsert> = {};
        if (!same.photo && v.photo) fill.photo = v.photo;
        if (!same.banner && v.banner) fill.banner = v.banner;
        if (!same.bannerLine && v.bannerLine) fill.bannerLine = v.bannerLine;
        if (Object.keys(fill).length) await tx.update(subcategories).set(fill).where(eq(subcategories.id, same.id));
        const clash = (["photo", "banner", "bannerLine"] as const).filter((k) => v[k] && same[k] && v[k] !== same[k]);
        summary.moved.push(`Variety ${v.name} of ${old.name} joined ${into.name}'s own ${same.name}${Object.keys(fill).length ? ` (took its ${Object.keys(fill).join(", ")})` : ""}.`);
        if (clash.length) summary.kept.push(`${into.name} › ${same.name} kept its own ${clash.join(", ")}; ${old.name}'s was not used.`);
      }

      const fill: Partial<typeof collections.$inferInsert> = {};
      const clash: string[] = [];
      for (const k of ["imageId", "banner", "bannerLine"] as const) {
        if (!old[k]) continue;
        if (!into[k]) fill[k] = old[k];
        else if (into[k] !== old[k]) clash.push(k === "imageId" ? "photo" : k === "bannerLine" ? "banner line" : k);
      }
      if (old.discountPercent > 0) {
        if (into.discountPercent === 0) Object.assign(fill, { discountPercent: old.discountPercent, discountStarts: old.discountStarts, discountEnds: old.discountEnds });
        else if (into.discountPercent !== old.discountPercent || into.discountStarts !== old.discountStarts || into.discountEnds !== old.discountEnds) {
          clash.push(`offer (${old.name} had ${old.discountPercent}% off)`);
        }
      }
      if (Object.keys(fill).length) {
        await tx.update(collections).set(fill).where(eq(collections.id, into.id));
        Object.assign(into, fill);
        summary.moved.push(`${old.name}'s ${Object.keys(fill).map((k) => (k === "imageId" ? "photo" : k)).join(", ")} to ${into.name}.`);
      }
      if (clash.length) summary.kept.push(`${into.name} kept its own ${clash.join(", ")}; ${old.name}'s was not used.`);

      await tx.delete(collections).where(eq(collections.id, old.id));
      summary.removed.push(`Deleted the old collection ${old.name} (${old.slug}); everything in it is listed above.`);
    }
    await tx.update(settings).set({ legacyCollectionsMerged: true });
  });

  for (const line of summary.moved) log(`Moved: ${line}`);
  for (const line of summary.kept) log(`Not merged: ${line}`);
  for (const line of summary.removed) log(line);
  return summary;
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
