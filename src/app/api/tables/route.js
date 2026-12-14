import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const auth = requireStaff(request);
    const includeTokens = !auth.errorResponse;
    const tables = await getStore().getTables({ includeTokens });
    return jsonNoStore(tables);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/tables]', err);
    return apiError('ไม่สามารถโหลดรายการโต๊ะได้', 500);
  }
}

export async function POST(request) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const created = await getStore().createTable(body);
    return jsonNoStore(created, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/tables]', err);
    return apiError('ไม่สามารถเพิ่มโต๊ะได้', 500);
  }
}
