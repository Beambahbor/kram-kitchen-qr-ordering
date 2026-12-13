import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { attachOrderItems } from '@/lib/helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const { code: rawCode } = await context.params;
  const code = decodeURIComponent(rawCode || '').trim().toUpperCase();
  const db = getDb();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) {
    return NextResponse.json({ error: `ไม่พบโต๊ะหมายเลข ${code} ในระบบ` }, { status: 404 });
  }

  const rawOrders = db
    .prepare(
      `SELECT * FROM orders
       WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'
       ORDER BY round_number ASC, id ASC`
    )
    .all(table.table_code);

  const orders = attachOrderItems(db, rawOrders);
  const unpaidOrders = orders.filter((o) => o.payment_status !== 'paid');
  const summary = {
    subtotal: Number(orders.reduce((s, o) => s + o.subtotal, 0).toFixed(2)),
    service_charge: Number(orders.reduce((s, o) => s + o.service_charge, 0).toFixed(2)),
    vat_amount: Number(orders.reduce((s, o) => s + o.vat_amount, 0).toFixed(2)),
    total_amount: Number(orders.reduce((s, o) => s + o.total_amount, 0).toFixed(2)),
    unpaid_total: Number(unpaidOrders.reduce((s, o) => s + o.total_amount, 0).toFixed(2)),
    is_fully_paid: orders.length > 0 && unpaidOrders.length === 0,
  };

  return NextResponse.json({ table, orders, summary });
}
