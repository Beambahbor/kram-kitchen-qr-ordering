import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { staff, errorResponse } = await requireStaff(request);
  if (errorResponse) return errorResponse;

  try {
    const includeRevenue = staff.role === 'owner' || staff.role === 'staff';
    const stats = await getStore().getAdminStats({ includeRevenue });
    return jsonNoStore(stats);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/admin/stats]', err);
    return apiError('ไม่สามารถโหลดสถิติร้านได้', 500);
  }
}
