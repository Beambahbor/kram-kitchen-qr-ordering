import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { attachOrderItems } from '@/lib/helpers';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { staff, errorResponse } = requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  const body = await request.json().catch(() => ({}));
  const { order_status, payment_status } = body;

  const db = getDb();
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) {
    return NextResponse.json({ error: 'ไม่พบออเดอร์' }, { status: 404 });
  }

  const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
  if (order_status && !allowedStatuses.includes(order_status)) {
    return NextResponse.json({ error: 'สถานะออเดอร์ไม่ถูกต้อง' }, { status: 400 });
  }

  const nextStatus = order_status || existing.order_status;
  const nextPayment = payment_status || existing.payment_status;

  db.prepare(`
    UPDATE orders
    SET order_status = ?,
        payment_status = ?,
        updated_at = datetime('now', 'localtime')
    WHERE id = ?
  `).run(nextStatus, nextPayment, id);

  if (nextStatus !== existing.order_status) {
    db.prepare(`
      INSERT INTO order_audit_logs (
        order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role
      ) VALUES (?, ?, ?, 'status_change', ?, ?, ?, ?)
    `).run(
      existing.id,
      existing.order_code,
      existing.table_code,
      existing.order_status,
      nextStatus,
      staff.display_name,
      staff.role
    );
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return NextResponse.json(attachOrderItems(db, [updated])[0]);
}
