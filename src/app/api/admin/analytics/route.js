import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = await requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  try {
    const analytics = await getStore().getAdminAnalytics();
    return jsonNoStore(analytics);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/admin/analytics]', err);
    return apiError('ไม่สามารถโหลดข้อมูลวิเคราะห์ยอดขายได้', 500);
  }
}
