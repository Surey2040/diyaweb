ALTER TABLE "collections" ADD COLUMN "banner" text;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "banner_line" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "subcategories" ADD COLUMN "banner" text;--> statement-breakpoint
ALTER TABLE "subcategories" ADD COLUMN "banner_line" text DEFAULT '' NOT NULL;