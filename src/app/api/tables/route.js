import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getDb();
  const tables = db.prepare('SELECT * FROM tables ORDER BY table_code ASC').all();
  const activeOrdersStmt = db.prepare(`
    SELECT
      COUNT(*) AS order_count,
      COALESCE(SUM(total_amount), 0) AS active_total,
      COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN total_amount ELSE 0 END), 0) AS unpaid_total
    FROM orders
    WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'
  `);

  const enriched = tables.map((t) => {
    const summary = activeOrdersStmt.get(t.table_code);
    return {
      ...t,
      order_count: summary.order_count,
      active_total: Number(summary.active_total.toFixed(2)),
      unpaid_total: Number(summary.unpaid_total.toFixed(2)),
    };
  });

  return NextResponse.json(enriched);
}

export async function POST(request) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const { table_code, zone = 'โซนหลัก', seats = 4 } = body;
  if (!table_code || !String(table_code).trim()) {
    return NextResponse.json({ error: 'กรุณาระบุเลขโต๊ะ เช่น A05' }, { status: 400 });
  }

  const db = getDb();
  const normalized = String(table_code).trim().toUpperCase();
  const exists = db.prepare('SELECT id FROM tables WHERE UPPER(table_code) = ?').get(normalized);
  if (exists) {
    return NextResponse.json({ error: `โต๊ะ ${normalized} มีอยู่ในระบบแล้ว` }, { status: 409 });
  }

  const result = db
    .prepare('INSERT INTO tables (table_code, zone, seats, status) VALUES (?, ?, ?, ?)')
    .run(normalized, String(zone).trim(), Number(seats) || 4, 'available');

  const created = db
    .prepare('SELECT * FROM tables WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return NextResponse.json(created, { status: 201 });
}
