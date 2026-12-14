import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStore().getRestaurant();
    return jsonNoStore(settings);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/restaurant]', err);
    return apiError('ไม่สามารถโหลดข้อมูลร้านได้', 500);
  }
}

export async function PUT(request) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const updated = await getStore().updateRestaurant(body);
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PUT /api/restaurant]', err);
    return apiError('ไม่สามารถบันทึกข้อมูลร้านได้', 500);
  }
}
