import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { code: rawCode } = await context.params;
    const code = String(rawCode || '').trim().toUpperCase();
    const body = await readJsonObject(request);
    const qrToken = request.headers.get('x-table-token') || body.qr_token || '';
    // Customer checkout always sends X-Table-Token; only treat as staff payment confirmation
    // when no customer QR token is present AND staff session cookie is valid.
    let bypassAuth = false;
    let staff = null;
    if (!qrToken) {
      const staffAuth = await requireStaff(request, ['owner', 'staff']);
      if (!staffAuth.errorResponse) {
        bypassAuth = true;
        staff = staffAuth.staff;
      }
    }
    const result = await getStore().payTableBill(code, body.payment_method || 'promptpay', {
      qrToken,
      bypassAuth,
      staff,
      expectedTotal: body.expected_total ?? null,
    });
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/tables/[code]/pay]', err);
    return apiError('ไม่สามารถบันทึกการชำระเงินได้', 500);
  }
}
