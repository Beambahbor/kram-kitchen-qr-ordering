const express = require('express');
const { db } = require('../db/database');
const { requireStaffAuth } = require('../middleware/staffAuth');

const router = express.Router();

// Protect all /api/admin/* endpoints for authenticated staff only
router.use(requireStaffAuth());

// GET /api/admin/stats
router.get('/stats', (req, res) => {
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

  res.json({
    today_revenue: Number(revenueRow.today_revenue.toFixed(2)),
    today_orders: revenueRow.today_orders,
    avg_order_value: avgOrder,
    active_kitchen_orders: activeKitchen,
    occupied_tables: occupiedTables,
    total_tables: totalTables,
    pending_service_calls: pendingCalls,
    is_open: Boolean(settings?.is_open ?? 1),
  });
});

// GET /api/admin/analytics (Owner & Staff)
router.get('/analytics', requireStaffAuth(['owner', 'staff']), (req, res) => {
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

  res.json({
    top_dishes: topDishes,
    payment_breakdown: paymentBreakdown,
    status_breakdown: statusBreakdown,
    audit_logs: auditLogs,
  });
});

// GET /api/admin/audit-logs
router.get('/audit-logs', (req, res) => {
  const logs = db.prepare('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 40').all();
  res.json(logs);
});

module.exports = router;
