import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { staff, errorResponse } = await requireStaff(request);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const data = await getStore().getAdminDashboard({
      staffRole: staff.role,
      tab: searchParams.get('tab') || 'kitchen',
      historyStatus: searchParams.get('historyStatus') || 'all',
      historySearch: searchParams.get('historySearch') || '',
    });
    return jsonNoStore({ ...data, staff });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/admin/dashboard]', err);
    return apiError('ไม่สามารถโหลดข้อมูลหลังบ้านได้', 500);
  }
}
