import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import {
  signStaffToken,
  buildStaffSessionCookie,
  getClientIp,
  isRateLimited,
  recordLoginFailure,
  clearLoginFailures,
} from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return apiError('ลองเข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารอ 5 นาทีแล้วลองใหม่', 429);
  }

  try {
    const body = await readJsonObject(request);
    const matched = await getStore().authenticateStaff({
      username: body.username,
      password: body.password,
    });

    if (!matched) {
      recordLoginFailure(ip);
      return apiError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
    }

    clearLoginFailures(ip);
    const token = signStaffToken(matched);
    const { password_hash: _ignoredHash, ...safeStaff } = matched;
    return jsonNoStore(
      { staff: safeStaff },
      { headers: { 'Set-Cookie': buildStaffSessionCookie(token) } }
    );
  } catch (err) {
    if (err instanceof StoreError) {
      recordLoginFailure(ip);
      return apiError(err.message, err.status);
    }
    console.error('[POST /api/auth/login]', err);
    return apiError('ไม่สามารถเข้าสู่ระบบได้ในขณะนี้', 500);
  }
}
