import { createClient } from '@supabase/supabase-js';

let browserClient = null;

/**
 * Browser-safe Supabase client (uses publishable/anon key).
 * Ready for Supabase Realtime subscriptions or Auth in Client Components.
 */
export function getSupabaseBrowserClient() {
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'ยังไม่ได้กำหนดค่า NEXT_PUBLIC_SUPABASE_URL หรือ NEXT_PUBLIC_SUPABASE_ANON_KEY'
    );
  }

  browserClient = createClient(url, anonKey);
  return browserClient;
}
