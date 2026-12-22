import "server-only";
import { asc, desc, eq, inArray, type SQL } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db/client";
import { collections, gallery, productPhotos, products, reviews, settings } from "@/db/schema";

/** What the shop's dress cards and the bag need. */
export type ProductCard = {
  id: number;
  name: string;
  price: number;
  sizes: string[];
  inStock: boolean;
  photo: string | null;
};

export type CollectionProductCard = ProductCard & { description: string };

export const getSettings = cache(async () => {
  const db = await getDb();
  const [row] = await db.select().from(settings);
  if (!row) throw new Error("The database is empty. Run: npm run db:setup");
  return row;
});

async function listProducts(where?: SQL) {
  const db = await getDb();
  return db.query.products.findMany({
    where,
    orderBy: [desc(products.createdAt), desc(products.id)],
    with: { photos: { orderBy: asc(productPhotos.position) } },
  });
}
export type ProductRow = Awaited<ReturnType<typeof listProducts>>[number];

export const toCard = (p: ProductRow): ProductCard => ({
  id: p.id, name: p.name, price: p.price, sizes: p.sizes, inStock: p.inStock, photo: p.photos[0]?.imageId ?? null,
});

export const getAllProducts = () => listProducts();
export const getCards = async (where?: SQL) => (await listProducts(where)).map(toCard);
export const getCardsByIds = (ids: number[]) => getCards(inArray(products.id, ids));
export const getCardsInCollection = (id: number) => getCards(eq(products.collectionId, id));
export const getCollectionEntries = async (id: number): Promise<CollectionProductCard[]> =>
  (await listProducts(eq(products.collectionId, id))).map((p) => ({ ...toCard(p), description: p.description }));

export const getProduct = cache(async (id: number) => {
  const db = await getDb();
  return db.query.products.findFirst({
    where: eq(products.id, id),
    with: { photos: { orderBy: asc(productPhotos.position) }, collection: true },
  });
});

export async function getCollections() {
  const db = await getDb();
  return db.select().from(collections).orderBy(asc(collections.position), asc(collections.id));
}

export const getCollection = cache(async (slug: string) => {
  const db = await getDb();
  return (await db.select().from(collections).where(eq(collections.slug, slug)))[0];
});

export async function getReviews() {
  const db = await getDb();
  return db.select().from(reviews).orderBy(desc(reviews.createdAt));
}

export async function getGallery(place: "landing" | "instagram"): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select().from(gallery).where(eq(gallery.place, place)).orderBy(asc(gallery.position));
  return rows.map((r) => r.imageId);
}
