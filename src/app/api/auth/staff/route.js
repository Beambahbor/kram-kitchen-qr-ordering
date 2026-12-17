import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const users = await getStore().getStaffUsers();
    return jsonNoStore(users);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/auth/staff]', err);
    return apiError('ไม่สามารถโหลดรายชื่อพนักงานได้', 500);
  }
}

export async function POST(request) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const body = await readJsonObject(request);
    const created = await getStore().createStaffUser(body);
    return jsonNoStore(created, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/auth/staff]', err);
    return apiError('ไม่สามารถเพิ่มบัญชีพนักงานได้', 500);
  }
}
