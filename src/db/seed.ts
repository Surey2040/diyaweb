import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Db } from "./client";
import { collections, gallery, productPhotos, products, settings } from "./schema";
import { storePhoto } from "@/lib/photos";

const ALL = ["S", "M", "L", "XL"];
const KIDS = ["2Y", "4Y", "6Y"];

/** Sample dresses, so the shop is not blank on the first run. Delete them from the admin panel. */
const SAMPLES: [name: string, photo: string, collection: string, sizes: string[], place: "new" | "best" | "catalogue"][] = [
  ["Printed kurti", "mustard", "short-kurthi", ALL, "new"],
  ["Satin gown", "teal", "rayon-top", ALL, "new"],
  ["Soft silk saree", "maroon", "raw-silk-set", [], "new"],
  ["Butta saree", "green", "raw-silk-set", [], "best"],
  ["Plain silk kurti", "indigo", "raw-silk-top", ALL, "best"],
  ["Kids frock", "sky", "cotton", KIDS, "best"],
  ["Draped gown", "coral", "rayon-top", ALL, "catalogue"],
  ["Printed saree", "maroon", "raw-silk-set", [], "catalogue"],
  ["Plum lehenga", "plum", "short-kurthi-back-knot", ALL, "catalogue"],
  ["Satin kurti", "mustard", "short-kurthi", ALL, "catalogue"],
  ["Anarkali", "rose", "short-kurthi-back-knot", ALL, "catalogue"],
  ["Pink lehenga", "pink", "cotton", ALL, "catalogue"],
];

/** Shop categories, in the order they show on the home page. */
export const COLLECTIONS = [
  { slug: "short-kurthi", name: "Short Kurthi" },
  { slug: "short-kurthi-back-knot", name: "Short Kurthi Back Knot" },
  { slug: "raw-silk-top", name: "Raw Silk Top" },
  { slug: "raw-silk-set", name: "Raw Silk Set" },
  { slug: "rayon-top", name: "Rayon Top" },
  { slug: "cotton", name: "Cotton" },
];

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
