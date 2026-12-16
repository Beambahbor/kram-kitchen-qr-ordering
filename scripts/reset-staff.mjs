import { config } from 'dotenv';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema.js';
import { DEFAULT_STAFF, nowIso } from '../src/lib/seedData.js';
import { hashPassword, validatePasswordStrength } from '../src/lib/passwordHash.js';

config({ path: '.env.local' });
config({ path: '.env' });

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ Missing DIRECT_URL or DATABASE_URL in .env.local / .env');
  process.exit(1);
}

const client = postgres(connectionString, { prepare: false, max: 1 });
const db = drizzle(client, { schema });

async function resetStaff() {
  console.log('🔄 Resetting staff_users table with new password-based accounts...');

  for (const s of DEFAULT_STAFF) {
    const check = validatePasswordStrength(s.password);
    if (!check.valid) {
      throw new Error(`Invalid default password for "${s.username}": ${check.error}`);
    }
  }

  const ts = nowIso();
  await db.transaction(async (tx) => {
    await tx.delete(schema.staffUsers);
    await tx.insert(schema.staffUsers).values(
      DEFAULT_STAFF.map((s) => ({
        username: s.username,
        display_name: s.display_name,
        role: s.role,
        password_hash: hashPassword(s.password),
        is_active: true,
        created_at: ts,
      }))
    );
  });

  console.log(`✅ Reset complete! Seeded ${DEFAULT_STAFF.length} staff accounts:`);
  for (const s of DEFAULT_STAFF) {
    console.log(`   - ${s.username} (${s.role})`);
  }
}

resetStaff()
  .catch((err) => {
    console.error('❌ Staff reset failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await client.end();
  });
