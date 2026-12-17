import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  const { staff, errorResponse } = await requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  try {
    const { code: rawCode } = await context.params;
    const code = String(rawCode || '').trim().toUpperCase();
    const body = await readJsonObject(request);
    const result = await getStore().clearTable(code, staff, {
      payment_method: body.payment_method || 'cash',
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/tables/[code]/clear]', err);
    return apiError('ไม่สามารถเคลียร์โต๊ะได้', 500);
  }
}
