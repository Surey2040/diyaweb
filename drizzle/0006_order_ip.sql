ALTER TABLE "orders" ADD COLUMN "ip" text;--> statement-breakpoint
CREATE INDEX "orders_ip" ON "orders" USING btree ("ip","created_at");--> statement-breakpoint
CREATE INDEX "orders_time" ON "orders" USING btree ("created_at");