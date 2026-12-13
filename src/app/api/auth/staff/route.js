import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { hashPin, requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, username, display_name, role, is_active, created_at FROM staff_users ORDER BY id ASC'
    )
    .all();
  return NextResponse.json(rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })));
}

export async function POST(request) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const cleanUser = String(body.username || '').trim();
  const cleanName = String(body.display_name || '').trim();
  const cleanPin = String(body.pin || '').trim();
  const role = body.role || 'staff';

  if (!cleanUser || !/^[a-zA-Z0-9_.-]{2,30}$/.test(cleanUser)) {
    return NextResponse.json(
      { error: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 2–30 ตัว' },
      { status: 400 }
    );
  }
  if (!cleanName) {
    return NextResponse.json({ error: 'กรุณากรอกชื่อแสดงผลของพนักงาน' }, { status: 400 });
  }
  if (!/^\d{4,6}$/.test(cleanPin)) {
    return NextResponse.json({ error: 'รหัส PIN ต้องเป็นตัวเลข 4–6 หลัก' }, { status: 400 });
  }
  if (!['owner', 'staff', 'kitchen'].includes(role)) {
    return NextResponse.json({ error: 'ตำแหน่งงานไม่ถูกต้อง' }, { status: 400 });
  }

  const db = getDb();
  const exists = db
    .prepare('SELECT id FROM staff_users WHERE LOWER(username) = ?')
    .get(cleanUser.toLowerCase());
  if (exists) {
    return NextResponse.json(
      { error: `ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว` },
      { status: 409 }
    );
  }

  const resInsert = db
    .prepare(
      'INSERT INTO staff_users (username, display_name, role, pin_hash, is_active) VALUES (?, ?, ?, ?, 1)'
    )
    .run(cleanUser, cleanName, role, hashPin(cleanPin));

  const created = db
    .prepare(
      'SELECT id, username, display_name, role, is_active, created_at FROM staff_users WHERE id = ?'
    )
    .get(Number(resInsert.lastInsertRowid));

  return NextResponse.json({ ...created, is_active: Boolean(created.is_active) }, { status: 201 });
}
