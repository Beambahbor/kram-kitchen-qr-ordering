import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  try {
    const { code: rawCode } = await context.params;
    const code = decodeURIComponent(rawCode || '').trim().toUpperCase();
    const session = await getStore().getTableSession(code);
    if (!session) {
      return apiError(`ไม่พบโต๊ะหมายเลข ${code} ในระบบ`, 404);
    }
    return jsonNoStore(session);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/tables/[code]]', err);
    return apiError('ไม่สามารถโหลดข้อมูลโต๊ะได้', 500);
  }
}
