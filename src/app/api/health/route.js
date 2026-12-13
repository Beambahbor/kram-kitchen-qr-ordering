import { jsonNoStore } from '@/lib/http';
import { getStorageBackend } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return jsonNoStore({
    ok: true,
    service: 'sailom-bangpu-nextjs',
    storage: getStorageBackend(),
    time: new Date().toISOString(),
  });
}
