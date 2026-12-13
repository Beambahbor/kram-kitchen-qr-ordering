import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  const { code: rawCode } = await context.params;
  const code = decodeURIComponent(rawCode || '').trim().toUpperCase();
  const db = getDb();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) {
    return NextResponse.json({ error: 'ไม่พบโต๊ะที่ระบุ' }, { status: 404 });
  }

  db.prepare(`
    UPDATE orders
    SET session_closed = 1,
        payment_status = CASE WHEN order_status != 'cancelled' THEN 'paid' ELSE payment_status END,
        order_status = CASE WHEN order_status NOT IN ('served', 'cancelled') THEN 'served' ELSE order_status END,
        updated_at = datetime('now', 'localtime')
    WHERE table_code = ? AND session_closed = 0
  `).run(table.table_code);

  db.prepare(`UPDATE service_calls SET status = 'resolved' WHERE table_code = ? AND status = 'pending'`).run(
    table.table_code
  );
  db.prepare(`UPDATE tables SET status = 'available' WHERE id = ?`).run(table.id);

  return NextResponse.json({ cleared: true, table_code: table.table_code });
}
