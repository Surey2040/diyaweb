-- Counts that dipped below 0 under the old rules become 0 first (a size at 0 or below was already shown sold out).
UPDATE "products" SET "size_stock" = (
  SELECT jsonb_object_agg(e.key, GREATEST(e.value::numeric, 0)) FROM jsonb_each_text("products"."size_stock") AS e
) WHERE "size_stock" IS NOT NULL AND jsonb_path_exists("size_stock", '$.* ? (@ < 0)');--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "stock_not_negative" CHECK ("products"."size_stock" IS NULL OR NOT jsonb_path_exists("products"."size_stock", '$.* ? (@ < 0)'));
