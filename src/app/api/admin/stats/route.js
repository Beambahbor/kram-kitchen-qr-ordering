import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireStaff(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const revenueRow = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount), 0) AS today_revenue, COUNT(*) AS today_orders
       FROM orders
       WHERE order_status != 'cancelled' AND date(created_at) = date('now', 'localtime')`
    )
    .get();

  const activeKitchen = db
    .prepare(
      `SELECT COUNT(*) AS count FROM orders
       WHERE order_status IN ('received', 'preparing', 'ready') AND session_closed = 0`
    )
    .get().count;

  const occupiedTables = db
    .prepare(`SELECT COUNT(*) AS count FROM tables WHERE status IN ('occupied', 'billing')`)
    .get().count;

  const totalTables = db.prepare('SELECT COUNT(*) AS count FROM tables').get().count;

  const pendingCalls = db
    .prepare(`SELECT COUNT(*) AS count FROM service_calls WHERE status = 'pending'`)
    .get().count;

  const settings = db.prepare('SELECT is_open FROM restaurant_settings WHERE id = 1').get();
  const avgOrder =
    revenueRow.today_orders > 0
      ? Number((revenueRow.today_revenue / revenueRow.today_orders).toFixed(2))
      : 0;

  return NextResponse.json({
    today_revenue: Number(revenueRow.today_revenue.toFixed(2)),
    today_orders: revenueRow.today_orders,
    avg_order_value: avgOrder,
    active_kitchen_orders: activeKitchen,
    occupied_tables: occupiedTables,
    total_tables: totalTables,
    pending_service_calls: pendingCalls,
    is_open: Boolean(settings?.is_open ?? 1),
  });
}
