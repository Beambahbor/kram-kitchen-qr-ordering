import { jsonNoStore, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { code: rawCode } = await context.params;
    const code = decodeURIComponent(rawCode || '').trim().toUpperCase();
    const body = await request.json().catch(() => ({}));
    const staffAuth = requireStaff(request);
    const bypassAuth = !staffAuth.errorResponse;
    const result = await getStore().payTableBill(code, body.payment_method || 'promptpay', {
      qrToken: body.qr_token || '',
      bypassAuth,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/tables/[code]/pay]', err);
    return apiError('ไม่สามารถบันทึกการชำระเงินได้', 500);
  }
}
