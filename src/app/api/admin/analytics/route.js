import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff']);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const topDishes = db
    .prepare(
      `SELECT
         oi.item_name,
         SUM(oi.quantity) AS total_qty,
         COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS total_revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.order_status != 'cancelled'
       GROUP BY oi.item_name
       ORDER BY total_qty DESC, total_revenue DESC
       LIMIT 6`
    )
    .all()
    .map((r) => ({
      item_name: r.item_name,
      total_qty: Number(r.total_qty),
      total_revenue: Number(Number(r.total_revenue).toFixed(2)),
    }));

  const paymentBreakdown = db
    .prepare(
      `SELECT
         CASE
           WHEN payment_status = 'pending' AND payment_method = 'unpaid' THEN 'unpaid'
           ELSE payment_method
         END AS method,
         COUNT(*) AS order_count,
         COALESCE(SUM(total_amount), 0) AS total_amount
       FROM orders
       WHERE order_status != 'cancelled'
       GROUP BY method
       ORDER BY total_amount DESC`
    )
    .all()
    .map((r) => ({
      method: r.method,
      order_count: Number(r.order_count),
      total_amount: Number(Number(r.total_amount).toFixed(2)),
    }));

  const statusBreakdown = db
    .prepare(
      `SELECT order_status, COUNT(*) AS count
       FROM orders
       GROUP BY order_status`
    )
    .all()
    .map((r) => ({
      status: r.order_status,
      count: Number(r.count),
    }));

  const auditLogs = db
    .prepare(
      `SELECT * FROM order_audit_logs
       ORDER BY id DESC
       LIMIT 30`
    )
    .all();

  return NextResponse.json({
    top_dishes: topDishes,
    payment_breakdown: paymentBreakdown,
    status_breakdown: statusBreakdown,
    audit_logs: auditLogs,
  });
}
