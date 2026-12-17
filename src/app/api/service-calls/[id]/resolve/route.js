import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { staff, errorResponse } = await requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const updated = await getStore().resolveServiceCall(Number(id), staff);
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PATCH /api/service-calls/[id]/resolve]', err);
    return apiError('ไม่สามารถปิดคำขอเรียกพนักงานได้', 500);
  }
}
