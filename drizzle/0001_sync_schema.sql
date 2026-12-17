-- Idempotent sync migration aligning 0000_cold_maverick.sql with src/db/schema.js
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'sailom' AND table_name = 'staff_users' AND column_name = 'pin_hash'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'sailom' AND table_name = 'staff_users' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE "sailom"."staff_users" RENAME COLUMN "pin_hash" TO "password_hash";
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "sailom"."orders" ALTER COLUMN "table_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "sailom"."orders" DROP CONSTRAINT IF EXISTS "orders_table_id_tables_id_fk";
--> statement-breakpoint
ALTER TABLE "sailom"."orders"
  ADD CONSTRAINT "orders_table_id_tables_id_fk"
  FOREIGN KEY ("table_id") REFERENCES "sailom"."tables"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_created_at_idx" ON "sailom"."orders" USING btree ("created_at");
