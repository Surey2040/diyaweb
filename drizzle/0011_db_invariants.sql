-- First put right any data the new rules would refuse, so this runs on a fresh database and on one in use.
-- A dress with two photos in the same slot keeps the first one saved.
DELETE FROM "product_photos" a USING "product_photos" b WHERE a."product_id" = b."product_id" AND a."position" = b."position" AND a."id" > b."id";--> statement-breakpoint
UPDATE "product_photos" SET "position" = 0 WHERE "position" < 0 AND NOT EXISTS (SELECT 1 FROM "product_photos" p WHERE p."product_id" = "product_photos"."product_id" AND p."position" = 0);--> statement-breakpoint
DELETE FROM "product_photos" WHERE "position" < 0;--> statement-breakpoint
-- Gallery photos in one place are numbered again 0, 1, 2… in the order they showed.
UPDATE "gallery" g SET "position" = r.n FROM (SELECT "id", row_number() OVER (PARTITION BY "place" ORDER BY "position", "id") - 1 AS n FROM "gallery") r WHERE g."id" = r."id" AND g."position" <> r.n;--> statement-breakpoint
UPDATE "collections" SET "discount_percent" = LEAST(GREATEST("discount_percent", 0), 100) WHERE "discount_percent" NOT BETWEEN 0 AND 100;--> statement-breakpoint
UPDATE "settings" SET "delivery_fee" = 0 WHERE "delivery_fee" < 0;--> statement-breakpoint
UPDATE "settings" SET "free_delivery_from" = 0 WHERE "free_delivery_from" < 0;--> statement-breakpoint
UPDATE "orders" SET "total" = 0 WHERE "total" < 0;--> statement-breakpoint
UPDATE "order_items" SET "price" = 0 WHERE "price" < 0;--> statement-breakpoint
DROP INDEX "product_photos_product";--> statement-breakpoint
CREATE UNIQUE INDEX "gallery_place_position" ON "gallery" USING btree ("place","position");--> statement-breakpoint
CREATE UNIQUE INDEX "product_photos_slot" ON "product_photos" USING btree ("product_id","position");--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "discount_percent_range" CHECK ("collections"."discount_percent" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "item_price_not_negative" CHECK ("order_items"."price" >= 0);--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "order_total_not_negative" CHECK ("orders"."total" >= 0);--> statement-breakpoint
ALTER TABLE "product_photos" ADD CONSTRAINT "product_photo_position" CHECK ("product_photos"."position" >= 0);--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "delivery_fee_not_negative" CHECK ("settings"."delivery_fee" >= 0);--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "free_delivery_not_negative" CHECK ("settings"."free_delivery_from" >= 0);