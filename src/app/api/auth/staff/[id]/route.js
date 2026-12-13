import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(request, context) {
  const { staff, errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (id === staff.id) {
    return NextResponse.json({ error: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' }, { status: 400 });
  }

  const db = getDb();
  const target = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id);
  if (!target) {
    return NextResponse.json({ error: 'ไม่พบบัญชีพนักงาน' }, { status: 404 });
  }

  if (target.role === 'owner') {
    const ownerCount = db
      .prepare(`SELECT COUNT(*) AS count FROM staff_users WHERE role = 'owner' AND is_active = 1`)
      .get().count;
    if (ownerCount <= 1) {
      return NextResponse.json(
        { error: 'ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ' },
        { status: 400 }
      );
    }
  }

  db.prepare('DELETE FROM staff_users WHERE id = ?').run(id);
  return NextResponse.json({ deleted: true, id });
}
