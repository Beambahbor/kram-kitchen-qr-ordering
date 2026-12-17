import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readJsonObject(request);
    const updated = await getStore().updateStaffPassword(Number(id), body);
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PATCH /api/auth/staff/[id]]', err);
    return apiError('ไม่สามารถเปลี่ยนรหัสผ่านพนักงานได้', 500);
  }
}

export async function DELETE(request, context) {
  const { staff, errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const result = await getStore().deleteStaffUser(Number(id), staff.id);
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[DELETE /api/auth/staff/[id]]', err);
    return apiError('ไม่สามารถลบบัญชีพนักงานได้', 500);
  }
}
