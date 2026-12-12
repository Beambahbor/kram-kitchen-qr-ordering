const express = require('express');
const { db } = require('../db/database');
const { requireStaffAuth } = require('../middleware/staffAuth');

const router = express.Router();

function getOrdersWithItemsForTable(tableCode) {
  const orders = db
    .prepare(
      `SELECT * FROM orders
       WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'
       ORDER BY round_number ASC, id ASC`
    )
    .all(tableCode);

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  return orders.map((o) => ({
    ...o,
    items: getItems.all(o.id).map((it) => ({
      ...it,
      selected_options: (() => {
        try {
          return JSON.parse(it.selected_options_json || '[]');
        } catch {
          return [];
        }
      })(),
    })),
  }));
}

// GET /api/tables
router.get('/', (req, res) => {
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

  res.json(enriched);
});

// GET /api/tables/:code
router.get('/:code', (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) {
    return res.status(404).json({ error: `ไม่พบโต๊ะหมายเลข ${code} ในระบบ` });
  }

  const orders = getOrdersWithItemsForTable(table.table_code);
  const unpaidOrders = orders.filter((o) => o.payment_status !== 'paid');
  const summary = {
    subtotal: Number(orders.reduce((s, o) => s + o.subtotal, 0).toFixed(2)),
    service_charge: Number(orders.reduce((s, o) => s + o.service_charge, 0).toFixed(2)),
    vat_amount: Number(orders.reduce((s, o) => s + o.vat_amount, 0).toFixed(2)),
    total_amount: Number(orders.reduce((s, o) => s + o.total_amount, 0).toFixed(2)),
    unpaid_total: Number(unpaidOrders.reduce((s, o) => s + o.total_amount, 0).toFixed(2)),
    is_fully_paid: orders.length > 0 && unpaidOrders.length === 0,
  };

  res.json({
    table,
    orders,
    summary,
  });
});

// POST /api/tables (Owner & Staff only)
router.post('/', requireStaffAuth(['owner', 'staff']), (req, res) => {
  const { table_code, zone = 'โซนหลัก', seats = 4 } = req.body;
  if (!table_code || !table_code.trim()) {
    return res.status(400).json({ error: 'กรุณาระบุเลขโต๊ะ เช่น A05' });
  }

  const normalized = table_code.trim().toUpperCase();
  const exists = db.prepare('SELECT id FROM tables WHERE UPPER(table_code) = ?').get(normalized);
  if (exists) {
    return res.status(409).json({ error: `โต๊ะ ${normalized} มีอยู่ในระบบแล้ว` });
  }

  const result = db
    .prepare('INSERT INTO tables (table_code, zone, seats, status) VALUES (?, ?, ?, ?)')
    .run(normalized, zone.trim(), Number(seats) || 4, 'available');

  const created = db.prepare('SELECT * FROM tables WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

// POST /api/tables/:code/pay
router.post('/:code/pay', (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const { payment_method = 'promptpay' } = req.body;

  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) return res.status(404).json({ error: 'ไม่พบโต๊ะที่ระบุ' });

  const unpaid = db
    .prepare(
      `SELECT id, total_amount FROM orders
       WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled' AND payment_status != 'paid'`
    )
    .all(table.table_code);

  if (unpaid.length === 0) {
    return res.status(400).json({ error: 'ไม่มีรายการค้างชำระสำหรับโต๊ะนี้' });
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
  res.json({
    table_code: table.table_code,
    payment_method,
    payment_status: nextPayStatus,
    paid_orders_count: unpaid.length,
    total_amount: totalPaid,
    reference_code: `SAILOM-${Date.now().toString().slice(-6)}`,
  });
});

// POST /api/tables/:code/clear (Owner & Staff only)
router.post('/:code/clear', requireStaffAuth(['owner', 'staff']), (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(code);
  if (!table) return res.status(404).json({ error: 'ไม่พบโต๊ะที่ระบุ' });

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

  res.json({ cleared: true, table_code: table.table_code });
});

module.exports = router;
