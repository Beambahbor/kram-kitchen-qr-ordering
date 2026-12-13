import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  const { code: rawCode } = await context.params;
  const code = decodeURIComponent(rawCode || '').trim().toUpperCase();
  const body = await request.json().catch(() => ({}));
  const payment_method = body.payment_method || 'promptpay';

  const db = getDb();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) {
    return NextResponse.json({ error: 'ไม่พบโต๊ะที่ระบุ' }, { status: 404 });
  }

  const unpaid = db
    .prepare(
      `SELECT id, total_amount FROM orders
       WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled' AND payment_status != 'paid'`
    )
    .all(table.table_code);

  if (unpaid.length === 0) {
    return NextResponse.json({ error: 'ไม่มีรายการค้างชำระสำหรับโต๊ะนี้' }, { status: 400 });
  }

  const isCash = payment_method === 'cash';
  const nextPayStatus = isCash ? 'pending' : 'paid';
  const nextTableStatus = isCash ? 'billing' : 'occupied';

  db.prepare(`
    UPDATE orders
    SET payment_method = ?, payment_status = ?, updated_at = datetime('now', 'localtime')
    WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled' AND payment_status != 'paid'
  `).run(payment_method, nextPayStatus, table.table_code);

  db.prepare('UPDATE tables SET status = ? WHERE id = ?').run(nextTableStatus, table.id);

  if (isCash) {
    db.prepare(`
      INSERT INTO service_calls (table_code, request_type, note, status)
      VALUES (?, 'check_bill', 'ลูกค้าเลือกชำระเงินสดที่เคาน์เตอร์/โต๊ะ', 'pending')
    `).run(table.table_code);
  }

  const totalPaid = Number(unpaid.reduce((sum, r) => sum + r.total_amount, 0).toFixed(2));
  return NextResponse.json({
    table_code: table.table_code,
    payment_method,
    payment_status: nextPayStatus,
    paid_orders_count: unpaid.length,
    total_amount: totalPaid,
    reference_code: `SAILOM-${Date.now().toString().slice(-6)}`,
  });
}
