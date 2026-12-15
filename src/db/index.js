import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema.js';

function createPgClient() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error('ยังไม่ได้กำหนดค่า DATABASE_URL สำหรับเชื่อมต่อ Supabase Postgres');
  }

  // Disable prepared statements & pg_type auto-fetch for Supabase PgBouncer Transaction Pooler (port 6543)
  return postgres(connectionString, {
    prepare: false,
    fetch_types: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

export function getPgClient() {
  if (!globalThis.__sailomPgClient) {
    globalThis.__sailomPgClient = createPgClient();
  }
  return globalThis.__sailomPgClient;
}

export function getDb() {
  if (!globalThis.__sailomDrizzleDb) {
    globalThis.__sailomDrizzleDb = drizzle(getPgClient(), { schema });
  }
  return globalThis.__sailomDrizzleDb;
}

export { schema };
