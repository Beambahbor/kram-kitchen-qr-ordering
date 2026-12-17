import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = await requireStaff(request);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending';
    const calls = await getStore().getServiceCalls(status);
    return jsonNoStore(calls);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/service-calls]', err);
    return apiError('ไม่สามารถโหลดการเรียกพนักงานได้', 500);
  }
}

export async function POST(request) {
  try {
    const body = await readJsonObject(request);
    const headerToken = request.headers.get('x-table-token') || '';
    const created = await getStore().createServiceCall({
      ...body,
      qr_token: headerToken || body.qr_token || '',
    });
    return jsonNoStore(created, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/service-calls]', err);
    return apiError('ไม่สามารถส่งคำขอเรียกพนักงานได้', 500);
  }
}
