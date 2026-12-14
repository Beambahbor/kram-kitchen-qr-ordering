import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { jsonNoStore } from '@/lib/http';
import { getStorageBackend } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const shouldCheckDb = searchParams.get('check') === 'db';

  const databaseConfigured = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  let dbStatus = databaseConfigured ? 'configured' : 'missing_env';
  let ok = true;

  if (shouldCheckDb) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      dbStatus = 'connected';
    } catch (err) {
      console.error('[GET /api/health]', err);
      ok = false;
      dbStatus = 'disconnected';
    }
  }

  return jsonNoStore(
    {
      ok,
      service: 'sailom-bangpu-nextjs',
      storage: getStorageBackend(),
      databaseConfigured,
      supabaseConfigured,
      db: dbStatus,
      time: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 }
  );
}
