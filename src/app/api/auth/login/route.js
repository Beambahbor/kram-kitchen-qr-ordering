import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  verifyPin,
  signStaffToken,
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
    return NextResponse.json(
      { error: 'ลองเข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารอ 5 นาทีแล้วลองใหม่' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const cleanPin = String(body.pin || '').trim();
  const cleanUser = String(body.username || '').trim().toLowerCase();

  if (!cleanPin) {
    return NextResponse.json({ error: 'กรุณากรอกรหัส PIN พนักงาน' }, { status: 400 });
  }

  const db = getDb();
  let matched = null;

  if (cleanUser) {
    const candidate = db
      .prepare('SELECT * FROM staff_users WHERE LOWER(username) = ? AND is_active = 1')
      .get(cleanUser);
    if (candidate && verifyPin(cleanPin, candidate.pin_hash)) {
      matched = candidate;
    }
  } else {
    const allActive = db.prepare('SELECT * FROM staff_users WHERE is_active = 1').all();
    const matches = allActive.filter((u) => verifyPin(cleanPin, u.pin_hash));
    if (matches.length === 1) {
      matched = matches[0];
    } else if (matches.length > 1) {
      return NextResponse.json(
        { error: 'พบพนักงานที่ใช้ PIN ซ้ำกัน กรุณาระบุชื่อผู้ใช้ด้วย' },
        { status: 400 }
      );
    }
  }

  if (!matched) {
    recordLoginFailure(ip);
    return NextResponse.json({ error: 'ชื่อผู้ใช้หรือรหัส PIN ไม่ถูกต้อง' }, { status: 401 });
  }

  clearLoginFailures(ip);
  const token = signStaffToken(matched);
  return NextResponse.json({
    token,
    staff: {
      id: matched.id,
      username: matched.username,
      display_name: matched.display_name,
      role: matched.role,
    },
  });
}
