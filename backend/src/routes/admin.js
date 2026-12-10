const express = require('express');
const { db } = require('../db/database');

const router = express.Router();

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

  res.json({
    today_revenue: Number(revenueRow.today_revenue.toFixed(2)),
    today_orders: revenueRow.today_orders,
    active_kitchen_orders: activeKitchen,
    occupied_tables: occupiedTables,
    total_tables: totalTables,
    pending_service_calls: pendingCalls,
  });
});

module.exports = router;
