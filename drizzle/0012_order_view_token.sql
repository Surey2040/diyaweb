ALTER TABLE "orders" ADD COLUMN "view_token" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_view_token" ON "orders" USING btree ("view_token");