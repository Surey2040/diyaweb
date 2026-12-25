import { relations, sql } from "drizzle-orm";
import {
  boolean, check, customType, date, index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { SizeStock } from "@/lib/stock";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Photos live in the database, so any host works without extra file storage. */
export const images = pgTable("images", {
  id: uuid().primaryKey().defaultRandom(),
  full: bytea().notNull(),
  thumb: bytea().notNull(),
  createdAt: createdAt(),
});

export const collections = pgTable(
  "collections",
  {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  position: integer().notNull().default(0),
  /** Whole-collection offer, like 20 for "20% off". 0 means no offer. Dates are India days, both included. */
  discountPercent: integer("discount_percent").notNull().default(0),
  discountStarts: date("discount_starts", { mode: "string" }),
  discountEnds: date("discount_ends", { mode: "string" }),
  /** The wide landing card at the top of the collection page: an uploaded photo id (null: its photo or first dress) and a short line. */
  banner: text(),
  bannerLine: text("banner_line").notNull().default(""),
  },
  (t) => [check("discount_percent_range", sql`${t.discountPercent} BETWEEN 0 AND 100`)],
);

/** Varieties inside a collection, like Short Kurthi in Kurtis: the round chips on the collection page. */
export const subcategories = pgTable(
  "subcategories",
  {
    id: serial().primaryKey(),
    collectionId: integer("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
    /** Set once when made, so dresses keep their variety when it is renamed. */
    slug: text().notNull(),
    name: text().notNull(),
    /** An uploaded photo's id, or a file path in /public like /hero/black-corset.webp. Empty for none. */
    photo: text().notNull().default(""),
    position: integer().notNull().default(0),
    /** The landing card shown when this variety is picked: an uploaded photo id (null: its chip photo) and a short line. */
    banner: text(),
    bannerLine: text("banner_line").notNull().default(""),
  },
  (t) => [uniqueIndex("subcategories_collection_slug").on(t.collectionId, t.slug)],
);

export const products = pgTable(
  "products",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    description: text().notNull().default(""),
    /** Whole rupees. 0 means "Ask price". */
    price: integer().notNull().default(0),
    /** The crossed-out "was" price. 0 means none. */
    mrp: integer().notNull().default(0),
    /** A sale price for some days only. 0 means no offer. Dates are India days, both included; empty means open. */
    offerPrice: integer("offer_price").notNull().default(0),
    offerStarts: date("offer_starts", { mode: "string" }),
    offerEnds: date("offer_ends", { mode: "string" }),
    sizes: text().array().notNull().default(sql`'{}'::text[]`),
    /** Sizes from `sizes` that are sold out right now. Worked out from `stock` when the dress counts stock. */
    soldOutSizes: text("sold_out_sizes").array().notNull().default(sql`'{}'::text[]`),
    fabric: text().notNull().default(""),
    /** Wash care, one instruction per line. */
    care: text().notNull().default(""),
    /** Short craft words, like "Coin work". */
    tags: text().array().notNull().default(sql`'{}'::text[]`),
    collectionId: integer("collection_id").references(() => collections.id, { onDelete: "set null" }),
    /** Sub-category slugs inside the collection, like "full-kurthi". */
    subcategories: text().array().notNull().default(sql`'{}'::text[]`),
    /** False: studio photos on a plain white background. True: full photos that fill the card. */
    fullPhotos: boolean("full_photos").notNull().default(false),
    /** The colour dot beside the name, like #27496d. Empty for none. */
    accent: text().notNull().default(""),
    /** This dress's colour in words, like "Black". Empty for none. */
    colourName: text("colour_name").notNull().default(""),
    /** The same word on every colour of one dress, like "anarkali-01": the dress page shows them side by side. Empty for none. */
    colourGroup: text("colour_group").notNull().default(""),
    isNew: boolean("is_new").notNull().default(false),
    /** Order in the New arrivals carousel, smallest first. */
    newPosition: integer("new_position").notNull().default(0),
    isBest: boolean("is_best").notNull().default(false),
    inCatalogue: boolean("in_catalogue").notNull().default(true),
    inStock: boolean("in_stock").notNull().default(true),
    /** Pieces left per size (see src/lib/stock.ts). Null: no counting, sold out is set by hand. At 0 everywhere the dress leaves the shop. */
    stock: jsonb("size_stock").$type<SizeStock>(),
    /** Hidden dresses are kept in admin but not shown or sold in the shop. */
    hidden: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    check("price_not_negative", sql`${t.price} >= 0`),
    check("mrp_not_negative", sql`${t.mrp} >= 0`),
    check("offer_price_not_negative", sql`${t.offerPrice} >= 0`),
    // No size may count below 0 pieces.
    check("stock_not_negative", sql`${t.stock} IS NULL OR NOT jsonb_path_exists(${t.stock}, '$.* ? (@ < 0)')`),
    index("products_collection").on(t.collectionId),
  ],
);

/** Position is the photo's slot: 0 front (the main photo), 1 back, 2 side. */
export const productPhotos = pgTable(
  "product_photos",
  {
    id: serial().primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    imageId: uuid("image_id").notNull().references(() => images.id, { onDelete: "cascade" }),
    position: integer().notNull().default(0),
  },
  (t) => [
    // One photo per slot: the dress's photos always come back in the same order.
    uniqueIndex("product_photos_slot").on(t.productId, t.position),
    check("product_photo_position", sql`${t.position} >= 0`),
  ],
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
    /** True while this order's pieces are taken out of the dresses' stock (from placing it until it is cancelled). */
    stockTaken: boolean("stock_taken").notNull().default(false),
    /** The shopper's IP from a trusted source (src/lib/client-ip.ts), for the per-IP order limit. Null when unknown. */
    ip: text(),
    /** The bag's checkout key: sending the same checkout again returns this order instead of making a second one. */
    requestKey: text("request_key"),
    /** Random, unguessable: the shopper's link to the order's status page (/order/{token}). Shows no name, phone or address. */
    viewToken: uuid("view_token").notNull().defaultRandom(),
    createdAt: createdAt(),
  },
  (t) => [
    check("order_total_not_negative", sql`${t.total} >= 0`),
    uniqueIndex("orders_code").on(t.code),
    uniqueIndex("orders_view_token").on(t.viewToken),
    uniqueIndex("orders_request_key").on(t.requestKey),
    index("orders_phone").on(t.phone, t.createdAt),
    index("orders_ip").on(t.ip, t.createdAt),
    index("orders_time").on(t.createdAt),
  ],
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
  (t) => [check("qty_positive", sql`${t.qty} > 0`), check("item_price_not_negative", sql`${t.price} >= 0`), index("order_items_order").on(t.orderId)],
);

/**
 * "Tell me when it is back": a shopper's phone number for a sold-out dress or size. Admin sees the list and messages
 * them on WhatsApp by hand once the piece is back (no automatic messages). Asking again for the same piece keeps one row.
 */
export const stockAlerts = pgTable(
  "stock_alerts",
  {
    id: serial().primaryKey(),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    /** The sold-out size, or "" for the whole dress (a free-size dress, or one sold out in every size). */
    size: text().notNull().default(""),
    phone: text().notNull(),
    /** The shopper's IP from a trusted source, for the per-IP limit. Null when unknown. */
    ip: text(),
    /** True once admin has told the shopper (or cleared it). */
    done: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("stock_alerts_piece_phone").on(t.productId, t.size, t.phone),
    index("stock_alerts_time").on(t.createdAt),
  ],
);

export const reviews = pgTable("reviews", {
  id: serial().primaryKey(),
  text: text().notNull(),
  name: text().notNull(),
  createdAt: createdAt(),
});

export const galleryPlace = pgEnum("gallery_place", ["landing", "instagram"]);

export const gallery = pgTable(
  "gallery",
  {
    id: serial().primaryKey(),
    place: galleryPlace().notNull(),
    imageId: uuid("image_id").notNull().references(() => images.id, { onDelete: "cascade" }),
    position: integer().notNull(),
  },
  // One photo per place in each spot: the photos always show in the same order.
  (t) => [uniqueIndex("gallery_place_position").on(t.place, t.position)],
);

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
    /** Landing hero photos chosen in admin (image ids). Null means the built-in bloom wall and model. */
    heroBackground: text("hero_background"),
    /** A cut-out with a see-through background, so the wordmark can weave around her. */
    heroModel: text("hero_model"),
    /** Rupees added to orders below `freeDeliveryFrom`. 0 means delivery is always free. */
    deliveryFee: integer("delivery_fee").notNull().default(60),
    /** Orders of this many rupees or more get free delivery. 0 means never free. */
    freeDeliveryFrom: integer("free_delivery_from").notNull().default(999),
    /**
     * The shop's promises, in the owner's words, each shown only once filled in (empty: never shown).
     * The site promises nothing the owner has not written here.
     */
    paymentMethods: text("payment_methods").notNull().default(""),
    sizeSwap: text("size_swap").notNull().default(""),
    dispatchTime: text("dispatch_time").notNull().default(""),
    packingPhoto: text("packing_photo").notNull().default(""),
    /** The owner's own return and refund policy, shown on /returns. Empty: that page states only what ordering itself does. */
    returnPolicy: text("return_policy").notNull().default(""),
    /**
     * Where the shop delivers and how long it takes, one rule per line: pincode beginnings, then = and the words to
     * show, like "600, 601 = 2 to 3 days" or "* = 5 to 8 days" (see src/lib/delivery-areas.ts). Empty: no pincode check.
     */
    deliveryAreas: text("delivery_areas").notNull().default(""),
    /** True once the dresses that used to be built into the code were copied into the database. */
    showcaseImported: boolean("showcase_imported").notNull().default(false),
    /** True once the varieties that used to be built into the code were copied into the database. */
    subcategoriesImported: boolean("subcategories_imported").notNull().default(false),
    /** True once the first six collection slugs were merged into the current ones (src/db/seed.ts). Never again after. */
    legacyCollectionsMerged: boolean("legacy_collections_merged").notNull().default(false),
  },
  (t) => [
    check("one_row", sql`${t.id} = 1`),
    check("delivery_fee_not_negative", sql`${t.deliveryFee} >= 0`),
    check("free_delivery_not_negative", sql`${t.freeDeliveryFrom} >= 0`),
  ],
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
export const collectionRelations = relations(collections, ({ many }) => ({ subcategories: many(subcategories) }));
export const subcategoryRelations = relations(subcategories, ({ one }) => ({
  collection: one(collections, { fields: [subcategories.collectionId], references: [collections.id] }),
}));
export const productPhotoRelations = relations(productPhotos, ({ one }) => ({
  product: one(products, { fields: [productPhotos.productId], references: [products.id] }),
}));
export const stockAlertRelations = relations(stockAlerts, ({ one }) => ({
  product: one(products, { fields: [stockAlerts.productId], references: [products.id] }),
}));
export const orderRelations =relations(orders, ({ many }) => ({ items: many(orderItems) }));
export const orderItemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
