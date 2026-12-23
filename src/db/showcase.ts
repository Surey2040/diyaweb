import { eq, inArray } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Db } from "./client";
import { collections, productPhotos, products, settings, subcategories } from "./schema";
import { BUILT_IN_SUBCATEGORIES } from "@/lib/collection-catalog";
import { storePhoto } from "@/lib/photos";

/** Copies the built-in varieties (Full Kurthi, Short Kurthi…) into the database once. Needs no files, so it runs anywhere. */
export async function importSubcategories(db: Db): Promise<boolean> {
  const [row] = await db.select({ done: settings.subcategoriesImported }).from(settings);
  if (!row || row.done) return false;
  await db.transaction(async (tx) => {
    const groups = await tx.select({ id: collections.id, slug: collections.slug }).from(collections);
    const values = groups.flatMap((g) => (BUILT_IN_SUBCATEGORIES[g.slug]?.items ?? []).map((s, position) => ({
      collectionId: g.id, slug: s.slug, name: s.name, photo: s.photo, position,
    })));
    if (values.length) await tx.insert(subcategories).values(values).onConflictDoNothing();
    await tx.update(settings).set({ subcategoriesImported: true }).where(eq(settings.id, 1));
  });
  return true;
}

/**
 * The 14 dresses that used to be written into the shop's code. They are copied into the database
 * once, so they can be edited, hidden or deleted in admin like any other dress.
 * Photos are files in /public, listed by slot: front, back, side.
 */
type ShowcaseDress = {
  name: string;
  collection: string;
  subcategories: string[];
  tags: string[];
  price: number;
  mrp: number;
  fabric: string;
  description: string;
  sizes: string[];
  soldOutSizes?: string[];
  accent: string;
  fullPhotos?: boolean;
  photos: [front: string | null, back?: string | null, side?: string | null];
  isNew?: boolean;
};

const ALL = ["S", "M", "L", "XL", "XXL"];
const TO_XL = ["S", "M", "L", "XL"];
const studio = (slug: string): ShowcaseDress["photos"] =>
  [`/arrivals/views/${slug}/front.webp`, `/arrivals/views/${slug}/back.webp`, `/arrivals/views/${slug}/side.webp`];

export const SHOWCASE: ShowcaseDress[] = [
  {
    name: "Indigo Geometric", collection: "kurtis", subcategories: ["full-kurthi"], tags: ["Coin work", "Bell sleeves"],
    price: 799, mrp: 1299, fabric: "Pure Cotton", sizes: ALL, soldOutSizes: ["XXL"], accent: "#27496d", photos: studio("indigo-geometric"), isNew: true,
    description: "Hand-block indigo cotton kurti elevated with oxidized silver coin neckline and breezy flared bell sleeves.",
  },
  {
    name: "Teal Embroidered", collection: "cotton", subcategories: ["embroidered-cotton"], tags: ["Hand yoke", "Cotton"],
    price: 849, mrp: 1399, fabric: "Soft Cotton", sizes: ALL, accent: "#2d6f80", photos: studio("teal-cotton"), isNew: true,
    description: "Breathable peacock-teal cotton crafted with delicate ivory botanical embroidery across the neckline and cuffs.",
  },
  {
    name: "Turquoise Lace", collection: "rayon", subcategories: ["flared-bell"], tags: ["Lace trim", "Flared"],
    price: 749, mrp: 1199, fabric: "Rayon Blend", sizes: ALL, soldOutSizes: ["S"], accent: "#1a8899", photos: studio("turquoise-lace"), isNew: true,
    description: "Festive turquoise print paired with crochet lace placket, antique gold buttons, and easy flared bell sleeves.",
  },
  {
    name: "Emerald Floral", collection: "kurtis", subcategories: ["full-kurthi"], tags: ["Block print", "Gota hem"],
    price: 899, mrp: 1499, fabric: "Cotton Slub", sizes: ALL, accent: "#236148", photos: studio("emerald-floral"), isNew: true,
    description: "Rich emerald A-line silhouette detailed with gold floral block prints and a playful scalloped gota tassel hem.",
  },
  {
    name: "Rust Lotus", collection: "raw-silks", subcategories: ["raw-silk-top"], tags: ["Lotus work", "Buttoned"],
    price: 949, mrp: 1599, fabric: "Handloom Cotton", sizes: ALL, soldOutSizes: ["XL"], accent: "#a84a2d", photos: studio("rust-lotus"), isNew: true,
    description: "Warm terracotta kurti finished with intricate ivory lotus threadwork and natural wooden buttons at the placket.",
  },
  {
    name: "Olive Dori", collection: "kurtis", subcategories: ["back-knot-kurthi"], tags: ["Tassel yoke", "Mirror work"],
    price: 829, mrp: 1299, fabric: "Linen Cotton", sizes: ALL, accent: "#5c683d", photos: studio("olive-dori"), isNew: true,
    description: "Earthy olive kurti highlighting mirror-studded yoke embroidery with handmade tie-up dori and matching tassels.",
  },
  {
    name: "Maroon Paisley Full Kurthi", collection: "kurtis", subcategories: ["full-kurthi"], tags: ["Full length", "Zari yoke"],
    price: 999, mrp: 1599, fabric: "Chanderi Blend", sizes: ALL, accent: "#7a2335", fullPhotos: true, photos: ["/arrivals/01-maroon-paisley.webp"],
    description: "Full-length maroon paisley kurti featuring an intricate antique gold zari neckline and breezy straight fall.",
  },
  {
    name: "Midnight Paisley Short Kurthi", collection: "kurtis", subcategories: ["short-kurthi"], tags: ["Short Kurthi", "Paisley"],
    price: 769, mrp: 1199, fabric: "Soft Cotton", sizes: TO_XL, accent: "#362044", photos: ["/hero/black-corset.webp"],
    description: "Fitted hip-length paisley corset short kurthi tailored for effortless denim or palazzos pairing.",
  },
  {
    name: "Blush Leaf Back Knot Kurthi", collection: "kurtis", subcategories: ["back-knot-kurthi"], tags: ["Back Knot", "Handblock"],
    price: 849, mrp: 1399, fabric: "Mul Cotton", sizes: ALL, accent: "#8f455e", photos: [null, "/hero/pink-back-knot.webp"],
    description: "Signature lace-up back knot kurti finished with handcrafted fabric tassels and delicate plum leaf block prints.",
  },
  {
    name: "Crimson Raw Silk Set", collection: "raw-silks", subcategories: ["raw-silk-set"], tags: ["Raw Silk Set", "Kurta + Pant"],
    price: 1699, mrp: 2499, fabric: "Pure Raw Silk Blend", sizes: ALL, accent: "#8b1e2b", photos: ["/hero/red-raw-silk.webp"],
    description: "Lustrous crimson two-piece raw silk kurta & straight trouser set crafted with tone-on-tone textured sleeve motifs.",
  },
  {
    name: "Olive Embroidered Raw Silk Top", collection: "raw-silks", subcategories: ["raw-silk-top"], tags: ["Raw Silk Top", "Bell sleeves"],
    price: 1099, mrp: 1699, fabric: "Silk Slub", sizes: TO_XL, accent: "#556138", fullPhotos: true, photos: ["/arrivals/07-olive-tassel.webp"],
    description: "Rich olive raw silk solo top elevated with antique gold floral embroidery and braided dori tassels.",
  },
  {
    name: "Indigo Courtyard Co-ord Set", collection: "co-ord-set", subcategories: ["printed-co-ords"], tags: ["Co-ord Set", "2-Piece"],
    price: 1399, mrp: 2099, fabric: "100% Cambric Cotton", sizes: ALL, accent: "#3d556e", fullPhotos: true, photos: ["/posters/everyday-edit.webp"],
    description: "Effortless two-piece co-ord pairing a breathable hand-block indigo tunic with tailored ivory cotton trousers.",
  },
  {
    name: "Lavender Botanical Rayon Top", collection: "rayon", subcategories: ["floral-rayon"], tags: ["Rayon", "Side tie-up"],
    price: 789, mrp: 1249, fabric: "Liva Soft Rayon", sizes: TO_XL, accent: "#7e608b", photos: ["/hero/lavender-floral.webp"],
    description: "Breezy pastel lavender tunic in buttery Liva rayon finished with delicate side tie-ups and bell sleeves.",
  },
  {
    name: "Peacock Daily Cotton Tunic", collection: "cotton", subcategories: ["cotton-tunics"], tags: ["Pure Cotton", "Everyday"],
    price: 699, mrp: 1099, fabric: "60s Cambric Cotton", sizes: ALL, accent: "#216a7a", fullPhotos: true, photos: ["/arrivals/02-peacock-blue.webp"],
    description: "Featherlight peacock-blue daily tunic in breathable pure cotton built for college, work, and sunny errands.",
  },
];

/**
 * Copies SHOWCASE into the database once. Needs the files in /public, so it runs on this computer
 * (the local database, or `npm run db:setup` for the online one), not on the host.
 * Dresses that were ticked "New arrivals" before stop being new arrivals: until now that tick showed
 * nowhere, and the carousel showed only the 6 built-in dresses.
 */
export async function importShowcase(
  db: Db,
  {
    read = (src: string) => readFile(path.join(process.cwd(), "public", src)).catch(() => null),
    log = (line: string) => console.warn(`[built-in dresses] ${line}`),
  }: { read?: (src: string) => Promise<Uint8Array | null>; log?: (line: string) => void } = {},
): Promise<boolean> {
  const [row] = await db.select({ done: settings.showcaseImported }).from(settings);
  if (!row || row.done) return false;

  // Read the photo files first, outside the transaction.
  const files = await Promise.all(SHOWCASE.map((dress) => Promise.all(dress.photos.map((src) => (src ? read(src) : null)))));
  const groups = await db.select({ id: collections.id, slug: collections.slug }).from(collections);
  // Copied on an earlier run (the rest were missing something then): never copied twice.
  const already = new Set(
    (await db.select({ name: products.name }).from(products).where(inArray(products.name, SHOWCASE.map((d) => d.name)))).map((p) => p.name),
  );

  // A dress goes in only with every photo and its collection; otherwise it waits, and the reason is logged.
  const problems: string[] = [];
  const ready = SHOWCASE.flatMap((dress, i) => {
    if (already.has(dress.name)) return [];
    const missing = [
      ...dress.photos.filter((src, slot) => src && !files[i]?.[slot]).map((src) => `photo ${src} is missing`),
      ...(groups.some((g) => g.slug === dress.collection) ? [] : [`collection "${dress.collection}" does not exist`]),
    ];
    if (missing.length) { problems.push(`${dress.name}: ${missing.join(", ")}.`); return []; }
    return [{ dress, files: files[i] ?? [] }];
  });
  // New-arrival places follow the list, so a dress copied on a later run still lands in its own place.
  const arrivalPlace = new Map(SHOWCASE.filter((d) => d.isNew).map((d, place) => [d.name, place]));

  await db.transaction(async (tx) => {
    // The first copy replaces the old "New arrivals" ticks (they showed nowhere); a later retry leaves the owner's ticks alone.
    if (already.size === 0 && ready.length) await tx.update(products).set({ isNew: false }).where(eq(products.isNew, true));
    for (const { dress, files: photos } of ready) {
      const { photos: _photos, collection, isNew = false, soldOutSizes = [], fullPhotos = false, ...rest } = dress;
      const [made] = await tx.insert(products).values({
        ...rest,
        soldOutSizes,
        fullPhotos,
        collectionId: groups.find((g) => g.slug === collection)!.id,
        isNew,
        newPosition: isNew ? arrivalPlace.get(dress.name) ?? 0 : 0,
        inCatalogue: false,
      }).returning({ id: products.id });
      for (const [slot, file] of photos.entries()) {
        if (file) await tx.insert(productPhotos).values({ productId: made!.id, imageId: await storePhoto(tx, file), position: slot });
      }
    }
    // Done only when every dress is in; otherwise the next start tries the missing ones again.
    if (!problems.length) await tx.update(settings).set({ showcaseImported: true }).where(eq(settings.id, 1));
  });

  for (const line of problems) log(line);
  if (problems.length) log(`${problems.length} dress(es) not copied yet. Put back the missing photo or collection; they are tried again on the next start.`);
  return ready.length > 0;
}
