import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { staff, errorResponse } = await requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readJsonObject(request);
    const updated = await getStore().updateOrderStatus(Number(id), body, staff);
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PATCH /api/orders/[id]/status]', err);
    return apiError('ไม่สามารถอัปเดตสถานะออเดอร์ได้', 500);
  }
}
