CREATE SCHEMA "sailom";
--> statement-breakpoint
CREATE TABLE "sailom"."categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "sailom"."categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."menu_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" double precision NOT NULL,
	"image_url" text DEFAULT '' NOT NULL,
	"is_popular" boolean DEFAULT false NOT NULL,
	"is_spicy" boolean DEFAULT false NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"options_json" text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sailom"."menu_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."order_audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"order_code" text NOT NULL,
	"table_code" text NOT NULL,
	"action" text NOT NULL,
	"from_status" text DEFAULT '' NOT NULL,
	"to_status" text DEFAULT '' NOT NULL,
	"staff_name" text DEFAULT 'ระบบ' NOT NULL,
	"staff_role" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sailom"."order_audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"menu_item_id" integer,
	"item_name" text NOT NULL,
	"unit_price" double precision NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"selected_options_json" text DEFAULT '[]' NOT NULL,
	"item_note" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sailom"."order_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_code" text NOT NULL,
	"table_id" integer NOT NULL,
	"table_code" text NOT NULL,
	"round_number" integer DEFAULT 1 NOT NULL,
	"subtotal" double precision DEFAULT 0 NOT NULL,
	"service_charge" double precision DEFAULT 0 NOT NULL,
	"vat_amount" double precision DEFAULT 0 NOT NULL,
	"total_amount" double precision DEFAULT 0 NOT NULL,
	"payment_method" text DEFAULT 'unpaid' NOT NULL,
	"payment_status" text DEFAULT 'pending' NOT NULL,
	"order_status" text DEFAULT 'received' NOT NULL,
	"customer_note" text DEFAULT '' NOT NULL,
	"session_closed" boolean DEFAULT false NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "orders_order_code_unique" UNIQUE("order_code")
);
--> statement-breakpoint
ALTER TABLE "sailom"."orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."restaurant_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tagline" text NOT NULL,
	"service_charge_rate" double precision DEFAULT 10 NOT NULL,
	"vat_rate" double precision DEFAULT 7 NOT NULL,
	"is_open" boolean DEFAULT true NOT NULL,
	CONSTRAINT "restaurant_settings_single_row" CHECK ("sailom"."restaurant_settings"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "sailom"."restaurant_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."service_calls" (
	"id" serial PRIMARY KEY NOT NULL,
	"table_code" text NOT NULL,
	"request_type" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sailom"."service_calls" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."staff_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"role" text DEFAULT 'staff' NOT NULL,
	"pin_hash" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "staff_users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "sailom"."staff_users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sailom"."tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"table_code" text NOT NULL,
	"zone" text DEFAULT 'โซนหลัก' NOT NULL,
	"seats" integer DEFAULT 4 NOT NULL,
	"status" text DEFAULT 'available' NOT NULL,
	"qr_token" text DEFAULT '' NOT NULL,
	"qr_updated_at" text DEFAULT '' NOT NULL,
	CONSTRAINT "tables_table_code_unique" UNIQUE("table_code")
);
--> statement-breakpoint
ALTER TABLE "sailom"."tables" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sailom"."menu_items" ADD CONSTRAINT "menu_items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "sailom"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sailom"."order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "sailom"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sailom"."order_items" ADD CONSTRAINT "order_items_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "sailom"."menu_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sailom"."orders" ADD CONSTRAINT "orders_table_id_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "sailom"."tables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "menu_items_category_id_idx" ON "sailom"."menu_items" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "order_audit_logs_order_id_idx" ON "sailom"."order_audit_logs" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "sailom"."order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_menu_item_id_idx" ON "sailom"."order_items" USING btree ("menu_item_id");--> statement-breakpoint
CREATE INDEX "orders_table_id_idx" ON "sailom"."orders" USING btree ("table_id");--> statement-breakpoint
CREATE INDEX "orders_table_code_session_idx" ON "sailom"."orders" USING btree ("table_code","session_closed");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "sailom"."orders" USING btree ("order_status");--> statement-breakpoint
CREATE INDEX "service_calls_status_idx" ON "sailom"."service_calls" USING btree ("status");--> statement-breakpoint
CREATE INDEX "service_calls_table_code_idx" ON "sailom"."service_calls" USING btree ("table_code");