import { jsonNoStore } from '@/lib/http';
import { buildClearStaffSessionCookie } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  return jsonNoStore(
    { ok: true },
    { headers: { 'Set-Cookie': buildClearStaffSessionCookie() } }
  );
}
