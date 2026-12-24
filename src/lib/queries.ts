import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import type { ArrivalSlide } from "@/components/ArrivalsCarousel";
import { getDb } from "@/db/client";
import { collections, gallery, orderItems, orders, productPhotos, products, reviews, settings, subcategories } from "@/db/schema";
import { dressPath } from "./dress-url";
import { photoUrl } from "./format";
import { priceToday, todayInIndia } from "./pricing";
import { rankDresses, SALES_DAYS, type RankFacts } from "./ranking";
import { fewLeftOf } from "./stock";

/** What the shop's dress cards and the bag need. `price` is today's price; `sizes` are the ones still in stock. */
export type ProductCard = {
  id: number;
  name: string;
  price: number;
  sizes: string[];
  inStock: boolean;
  photo: string | null;
  /** Counted sizes with only a few pieces left (see FEW_LEFT): those are asked for on WhatsApp, not bagged. */
  fewLeft?: Record<string, number>;
};

/** Photo slots, by position. */
export const PHOTO_SLOTS = ["Front", "Back", "Side"] as const;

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
    with: { photos: { orderBy: asc(productPhotos.position) }, collection: true },
  });
}
export type ProductRow = Awaited<ReturnType<typeof listProducts>>[number];

/** Shop pages never list or sell hidden dresses. */
const visible = (where?: SQL) => (where ? and(eq(products.hidden, false), where) : eq(products.hidden, false));
/** Shop lists also leave out dresses whose counted stock has run out; they come back when restocked.
    (A dress marked sold out by hand, with no counting, still shows as "Sold out".) */
const listed = (where?: SQL) => visible(and(or(isNull(products.stock), eq(products.inStock, true)), where));

export const toCard = (p: ProductRow, today = todayInIndia()): ProductCard => {
  const sold = new Set(p.soldOutSizes);
  const fewLeft = fewLeftOf(p.sizes, p.stock);
  return {
    id: p.id,
    name: p.name,
    price: priceToday(p, p.collection, today).price,
    sizes: p.sizes.filter((s) => !sold.has(s)),
    // A dress whose every size is sold out is sold out.
    inStock: p.inStock && (p.sizes.length === 0 || p.sizes.some((s) => !sold.has(s))),
    photo: p.photos[0]?.imageId ?? null,
    ...(fewLeft ? { fewLeft } : {}),
  };
};

/** Everything the quick view, the carousel and the collection cards show. */
export function toSlide(p: ProductRow, today = todayInIndia()): ArrivalSlide {
  const { price, mrp, offerEnds } = priceToday(p, p.collection, today);
  const views = p.photos.map((photo) => ({
    label: PHOTO_SLOTS[photo.position] ?? `Photo ${photo.position + 1}`,
    src: photoUrl(photo.imageId, "full")!,
    thumb: photoUrl(photo.imageId, "thumb")!,
    full: p.fullPhotos,
  }));
  const card = toCard(p, today);
  return {
    key: `p-${p.id}`,
    productId: p.id,
    href: dressPath(p.id, p.name),
    image: views[0]?.src ?? null,
    thumb: views[0]?.thumb ?? null,
    title: p.name,
    description: p.tags.join(" · "),
    tags: p.tags,
    // A running discount shows as "−38%" instead.
    badge: mrp > price ? "" : p.isNew ? "New" : "",
    fit: p.fullPhotos ? "cover" : "contain",
    bg: p.fullPhotos ? "#f7f4f1" : "#ffffff",
    ...(p.accent ? { accent: p.accent } : {}),
    ...(p.colourName ? { colourName: p.colourName } : {}),
    ...(p.colourGroup ? { colourGroup: p.colourGroup } : {}),
    price,
    mrp,
    ...(offerEnds ? { offerEnds } : {}),
    ...(p.fabric ? { fabric: p.fabric } : {}),
    ...(p.description ? { details: p.description } : {}),
    care: p.care.split("\n").map((l) => l.trim()).filter(Boolean),
    sizes: p.sizes,
    soldOutSizes: p.soldOutSizes,
    soldOut: !card.inStock,
    ...(card.fewLeft ? { fewLeft: card.fewLeft } : {}),
    ...(p.collection ? { collection: p.collection.slug, collectionName: p.collection.name } : {}),
    subcategories: p.subcategories,
    views,
  };
}

/**
 * The short slide every shop page carries for each dress (search, the bag's suggestions, "More from",
 * collection covers): no description, care, varieties or photo gallery, only the small cover photo.
 * The quick view fetches the full slide from /api/dress/{id} when it opens one.
 */
export function toCatalogItem(p: ProductRow, today = todayInIndia()): ArrivalSlide {
  const { details: _details, care: _care, subcategories: _subs, views, image: _image, description: _description, ...rest } = toSlide(p, today);
  const first = views?.[0];
  return {
    ...rest,
    image: null,
    description: "",
    // The cover alone, small: the quick view shows it until the full photos arrive.
    views: first ? [{ ...first, src: first.thumb ?? first.src }] : [],
  };
}

/** All dresses, hidden ones too: for admin. */
export const getAllProducts = () => listProducts();

/** Every dress the shop shows. Cached for one page view. */
export const getShopProducts = cache(() => listProducts(listed()));


/** One dress the shop shows, in full: for the quick view, which opens with only the short slide. */
export async function getDressSlide(id: number): Promise<ArrivalSlide | null> {
  const [p] = await listProducts(visible(eq(products.id, id)));
  return p ? toSlide(p) : null;
}

/** For the bag and likes: a dress that ran out stays there, marked "Sold out", instead of vanishing. */
export const getCardsByIds = async (ids: number[]) => {
  const today = todayInIndia();
  return (await listProducts(visible(inArray(products.id, ids)))).map((p) => toCard(p, today));
};

/** New arrivals carousel, in the order set in admin. */
export async function getArrivals(): Promise<ArrivalSlide[]> {
  const today = todayInIndia();
  return (await getShopProducts())
    .filter((p) => p.isNew)
    .sort((a, b) => a.newPosition - b.newPosition || b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
    .map((p) => toSlide(p, today));
}

/** Pieces of each dress in orders of the last SALES_DAYS days (cancelled ones left out). Read once per page view. */
export const getRecentSales = cache(async (): Promise<Map<number, number>> => {
  const db = await getDb();
  const since = new Date(Date.now() - SALES_DAYS * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ id: orderItems.productId, sold: sql<number>`sum(${orderItems.qty})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(ne(orders.status, "cancelled"), gte(orders.createdAt, since), isNotNull(orderItems.productId)))
    .groupBy(orderItems.productId);
  return new Map(rows.map((r) => [r.id!, Number(r.sold)]));
});

/** The ranking facts of a dress (see src/lib/ranking.ts). */
const rankFacts = (p: ProductRow, sales: Map<number, number>, today: string): RankFacts => ({
  id: p.id,
  inStock: toCard(p, today).inStock,
  isNew: p.isNew,
  sold: sales.get(p.id) ?? 0,
  price: priceToday(p, p.collection, today).price,
  createdAt: p.createdAt,
});

/** Every shown dress's id in the shop's order, for /shop (the dresses themselves come with the layout's catalog). */
export async function getRankedShopIds(): Promise<number[]> {
  const today = todayInIndia();
  const [all, sales] = await Promise.all([getShopProducts(), getRecentSales()]);
  return rankDresses(all, (p) => rankFacts(p, sales, today)).map((p) => p.id);
}

/** How many dresses the home page's shop grid shows (2 rows on a laptop, 4 on a phone). */
export const HOME_GRID_SIZE = 8;

/**
 * The home page's shop grid: dresses ticked "Catalogue" in admin first, then the rest, each in the shop's order
 * (best sellers rise); only ones that can be bought, and none already shown in New arrivals above it.
 * Also the number of dresses in /shop, for "View all".
 */
export async function getHomeGrid(): Promise<{ ids: number[]; total: number }> {
  const today = todayInIndia();
  const [all, sales] = await Promise.all([getShopProducts(), getRecentSales()]);
  const ranked = rankDresses(all, (p) => rankFacts(p, sales, today));
  const inStock = ranked.filter((p) => toCard(p, today).inStock);
  const notNew = inStock.filter((p) => !p.isNew);
  // New arrivals (already shown above) only fill up the rows, so the grid never stands half empty.
  const order = [...notNew.filter((p) => p.inCatalogue), ...notNew.filter((p) => !p.inCatalogue), ...inStock.filter((p) => p.isNew)];
  // Whole rows of 4 (laptop) when there are enough, so the last row is never ragged.
  const count = order.length >= HOME_GRID_SIZE ? HOME_GRID_SIZE : order.length >= 4 ? order.length - (order.length % 4) : order.length;
  const ids = order.slice(0, count).map((p) => p.id);
  return { ids, total: all.length };
}

/** A collection page's dresses in the shop's order: buyable first, sold out last (src/lib/ranking.ts). */
export async function getCollectionSlides(id: number): Promise<ArrivalSlide[]> {
  const today = todayInIndia();
  const [all, sales] = await Promise.all([getShopProducts(), getRecentSales()]);
  return rankDresses(all.filter((p) => p.collectionId === id), (p) => rankFacts(p, sales, today)).map((p) => toSlide(p, today));
}

/** One dress, hidden or not: admin edits hidden ones, and the dress page checks `hidden` itself. */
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

/** Varieties of one collection, or of all collections, in their set order. */
export async function getSubcategories(collectionId?: number) {
  const db = await getDb();
  return db.select().from(subcategories)
    .where(collectionId === undefined ? undefined : eq(subcategories.collectionId, collectionId))
    .orderBy(asc(subcategories.position), asc(subcategories.id));
}

export const getCollection = cache(async (slug: string) => {
  const db = await getDb();
  return (await db.select().from(collections).where(eq(collections.slug, slug)))[0];
});

/** How many reviews the shop pages show (newest first): every page carries them, so they stay few. */
export const REVIEWS_SHOWN = 12;

/** The newest reviews, for the shop pages. One query per page view. Admin lists all with getAllReviews. */
export const getReviews = cache(async () => {
  const db = await getDb();
  return db.select().from(reviews).orderBy(desc(reviews.createdAt), desc(reviews.id)).limit(REVIEWS_SHOWN);
});

export async function getAllReviews() {
  const db = await getDb();
  return db.select().from(reviews).orderBy(desc(reviews.createdAt));
}

export async function getGallery(place: "landing" | "instagram"): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select().from(gallery).where(eq(gallery.place, place)).orderBy(asc(gallery.position));
  return rows.map((r) => r.imageId);
}
