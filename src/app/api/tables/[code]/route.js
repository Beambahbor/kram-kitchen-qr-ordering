import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  try {
    const { code: rawCode } = await context.params;
    const code = String(rawCode || '').trim().toUpperCase();
    const { searchParams } = new URL(request.url);
    const qrToken = request.headers.get('x-table-token') || searchParams.get('token') || '';
    let bypassAuth = false;
    if (!qrToken) {
      const staffAuth = await requireStaff(request, ['owner', 'staff']);
      bypassAuth = !staffAuth.errorResponse;
    }

    const session = await getStore().getTableSession(code, { qrToken, bypassAuth });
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

export async function DELETE(request, context) {
  const { staff, errorResponse } = await requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  try {
    const { code: rawCode } = await context.params;
    const code = String(rawCode || '').trim().toUpperCase();
    const result = await getStore().deleteTable(code, staff);
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[DELETE /api/tables/[code]]', err);
    return apiError('ไม่สามารถลบโต๊ะได้', 500);
  }
}
