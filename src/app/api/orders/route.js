import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { staff, errorResponse } = await requireStaff(request);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const isKitchen = staff.role === 'kitchen';
    const orders = await getStore().getOrders({
      table: searchParams.get('table'),
      status: searchParams.get('status'),
      paymentStatus: isKitchen ? null : searchParams.get('paymentStatus'),
      search: searchParams.get('search'),
      activeOnly: isKitchen ? true : searchParams.get('activeOnly'),
    });
    return jsonNoStore(orders);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/orders]', err);
    return apiError('ไม่สามารถโหลดรายการออเดอร์ได้', 500);
  }
}

export async function POST(request) {
  try {
    const body = await readJsonObject(request);
    const headerToken = request.headers.get('x-table-token') || '';
    const created = await getStore().createOrder({
      ...body,
      qr_token: headerToken || body.qr_token || '',
    });
    return jsonNoStore(created, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/orders]', err);
    return apiError('ไม่สามารถส่งออเดอร์เข้าครัวได้ กรุณาลองอีกครั้ง', 500);
  }
}
