import { relations, sql } from "drizzle-orm";
import {
  boolean, check, customType, index, integer, pgEnum, pgTable, serial, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Photos live in the database, so any host works without extra file storage. */
export const images = pgTable("images", {
  id: uuid().primaryKey().defaultRandom(),
  full: bytea().notNull(),
  thumb: bytea().notNull(),
  createdAt: createdAt(),
});

export const collections = pgTable("collections", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  position: integer().notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    description: text().notNull().default(""),
    /** Whole rupees. 0 means "Ask price". */
    price: integer().notNull().default(0),
    sizes: text().array().notNull().default(sql`'{}'::text[]`),
    collectionId: integer("collection_id").references(() => collections.id, { onDelete: "set null" }),
    isNew: boolean("is_new").notNull().default(false),
    isBest: boolean("is_best").notNull().default(false),
    inCatalogue: boolean("in_catalogue").notNull().default(true),
    inStock: boolean("in_stock").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [check("price_not_negative", sql`${t.price} >= 0`), index("products_collection").on(t.collectionId)],
);

/** Position 0 is the main photo. */
export const productPhotos = pgTable(
  "product_photos",
  {
    id: serial().primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    imageId: uuid("image_id").notNull().references(() => images.id, { onDelete: "cascade" }),
    position: integer().notNull().default(0),
  },
  (t) => [index("product_photos_product").on(t.productId, t.position)],
);

export const orderStatus = pgEnum("order_status", ["new", "confirmed", "sent", "done", "cancelled"]);

export const orders = pgTable(
  "orders",
  {
    id: serial().primaryKey(),
    code: text().notNull(),
    name: text().notNull(),
    phone: text().notNull(),
    address: text().notNull().default(""),
    note: text().notNull().default(""),
    /** Sum of the priced items, in rupees. */
    total: integer().notNull(),
    /** False when a dress in the order had no price yet. */
    fullyPriced: boolean("fully_priced").notNull(),
    status: orderStatus().notNull().default("new"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("orders_code").on(t.code), index("orders_phone").on(t.phone, t.createdAt)],
);

/** Name and price are copied, so old orders stay right when a dress changes. */
export const orderItems = pgTable(
  "order_items",
  {
    id: serial().primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text().notNull(),
    size: text().notNull().default(""),
    qty: integer().notNull(),
    price: integer().notNull(),
  },
  (t) => [check("qty_positive", sql`${t.qty} > 0`), index("order_items_order").on(t.orderId)],
);

export const reviews = pgTable("reviews", {
  id: serial().primaryKey(),
  text: text().notNull(),
  name: text().notNull(),
  createdAt: createdAt(),
});

export const galleryPlace = pgEnum("gallery_place", ["landing", "instagram"]);

export const gallery = pgTable("gallery", {
  id: serial().primaryKey(),
  place: galleryPlace().notNull(),
  imageId: uuid("image_id").notNull().references(() => images.id, { onDelete: "cascade" }),
  position: integer().notNull(),
});

/** One row only, id 1. */
export const settings = pgTable(
  "settings",
  {
    id: integer().primaryKey().default(1),
    whatsapp: text().notNull().default(""),
    instagram: text().notNull().default(""),
    address: text().notNull().default(""),
    hours: text().notNull().default(""),
    headline: text().notNull().default("Dress up first."),
    tagline: text().notNull().default("The occasion can catch up."),
  },
  (t) => [check("one_row", sql`${t.id} = 1`)],
);

/** Failed admin logins, to slow down password guessing. */
export const loginFailures = pgTable(
  "login_failures",
  { id: serial().primaryKey(), ip: text().notNull(), createdAt: createdAt() },
  (t) => [index("login_failures_time").on(t.createdAt)],
);

export const productRelations = relations(products, ({ one, many }) => ({
  collection: one(collections, { fields: [products.collectionId], references: [collections.id] }),
  photos: many(productPhotos),
}));
export const productPhotoRelations = relations(productPhotos, ({ one }) => ({
  product: one(products, { fields: [productPhotos.productId], references: [products.id] }),
}));
export const orderRelations = relations(orders, ({ many }) => ({ items: many(orderItems) }));
export const orderItemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
