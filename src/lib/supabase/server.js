import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase admin client (uses SUPABASE_SERVICE_ROLE_KEY).
 * NEVER import this file into Client Components.
 */
export function getSupabaseAdminClient() {
  if (globalThis.__sailomSupabaseAdmin) {
    return globalThis.__sailomSupabaseAdmin;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'ยังไม่ได้กำหนดค่า NEXT_PUBLIC_SUPABASE_URL หรือ SUPABASE_SERVICE_ROLE_KEY สำหรับฝั่งเซิร์ฟเวอร์'
    );
  }

  globalThis.__sailomSupabaseAdmin = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return globalThis.__sailomSupabaseAdmin;
}
