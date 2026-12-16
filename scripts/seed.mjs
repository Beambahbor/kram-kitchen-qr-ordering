import { config } from 'dotenv';
import { count, eq, isNull, or } from 'drizzle-orm';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema.js';
import {
  DEFAULT_RESTAURANT,
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_TABLES,
  DEFAULT_STAFF,
  nowIso,
} from '../src/lib/seedData.js';
import { hashPassword } from '../src/lib/passwordHash.js';
import { generateQrToken } from '../src/lib/storeHelpers.js';

config({ path: '.env.local' });
config({ path: '.env' });

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ Missing DIRECT_URL or DATABASE_URL in .env.local / .env');
  process.exit(1);
}

const client = postgres(connectionString, { prepare: false, max: 1 });
const db = drizzle(client, { schema });

async function seed() {
  console.log('🌱 Seeding Supabase Postgres database...');

  // 1. Restaurant settings
  await db
    .insert(schema.restaurantSettings)
    .values({
      id: 1,
      name: DEFAULT_RESTAURANT.name,
      tagline: DEFAULT_RESTAURANT.tagline,
      service_charge_rate: DEFAULT_RESTAURANT.service_charge_rate,
      vat_rate: DEFAULT_RESTAURANT.vat_rate,
      is_open: true,
    })
    .onConflictDoNothing({ target: schema.restaurantSettings.id });

  // 2. Categories & Menu items
  const [{ total: catCount }] = await db.select({ total: count() }).from(schema.categories);
  if (Number(catCount) === 0) {
    const catMap = {};
    for (const cat of DEFAULT_CATEGORIES) {
      const [inserted] = await db
        .insert(schema.categories)
        .values({
          name: cat.name,
          slug: cat.slug,
          sort_order: cat.sort_order,
        })
        .onConflictDoNothing({ target: schema.categories.slug })
        .returning({ id: schema.categories.id });

      if (inserted) {
        catMap[cat.slug] = inserted.id;
      }
    }

    const [{ total: itemCount }] = await db.select({ total: count() }).from(schema.menuItems);
    if (Number(itemCount) === 0) {
      await db.insert(schema.menuItems).values(
        DEFAULT_MENU_ITEMS.map((item) => ({
          category_id: catMap[item.category],
          name: item.name,
          description: item.description,
          price: item.price,
          image_url: item.image_url,
          is_popular: Boolean(item.is_popular),
          is_spicy: Boolean(item.is_spicy),
          is_available: true,
          options_json: JSON.stringify(item.options || []),
        }))
      );
    }
    console.log(`✅ Seeded ${DEFAULT_CATEGORIES.length} categories & ${DEFAULT_MENU_ITEMS.length} menu items`);
  } else {
    console.log(`⏭️  Categories already exist (${catCount}), skipping menu seed`);
  }

  // 3. Tables & QR tokens
  const ts = nowIso();
  const [{ total: tableCount }] = await db.select({ total: count() }).from(schema.tables);
  if (Number(tableCount) === 0) {
    await db
      .insert(schema.tables)
      .values(
        DEFAULT_TABLES.map((t) => ({
          table_code: t.table_code,
          zone: t.zone,
          seats: t.seats,
          status: 'available',
          qr_token: generateQrToken(),
          qr_updated_at: ts,
        }))
      )
      .onConflictDoNothing({ target: schema.tables.table_code });
    console.log(`✅ Seeded ${DEFAULT_TABLES.length} tables with QR tokens`);
  } else {
    const missingQr = await db
      .select({ id: schema.tables.id })
      .from(schema.tables)
      .where(or(eq(schema.tables.qr_token, ''), isNull(schema.tables.qr_token)));

    for (const row of missingQr) {
      await db
        .update(schema.tables)
        .set({ qr_token: generateQrToken(), qr_updated_at: ts })
        .where(eq(schema.tables.id, row.id));
    }
    console.log(`⏭️  Tables already exist (${tableCount}), backfilled ${missingQr.length} missing QR tokens`);
  }

  // 4. Staff users
  const [{ total: staffCount }] = await db.select({ total: count() }).from(schema.staffUsers);
  if (Number(staffCount) === 0) {
    await db
      .insert(schema.staffUsers)
      .values(
        DEFAULT_STAFF.map((s) => ({
          username: s.username,
          display_name: s.display_name,
          role: s.role,
          password_hash: hashPassword(s.password),
          is_active: true,
          created_at: ts,
        }))
      )
      .onConflictDoNothing({ target: schema.staffUsers.username });
    console.log(`✅ Seeded ${DEFAULT_STAFF.length} default staff accounts`);
  } else {
    console.log(`⏭️  Staff users already exist (${staffCount}), skipping staff seed`);
  }

  console.log('🎉 Seed completed!');
}

seed()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await client.end();
  });
