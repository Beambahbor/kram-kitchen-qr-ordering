const express = require('express');
const { db } = require('../db/database');
const { requireStaffAuth } = require('../middleware/staffAuth');

const router = express.Router();

function attachItems(orders) {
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

// GET /api/orders (Staff only — customers use GET /api/tables/:code)
router.get('/', requireStaffAuth(), (req, res) => {
  const { table, status, paymentStatus, search, activeOnly } = req.query;
  let sql = 'SELECT * FROM orders WHERE 1=1';
  const params = [];

  if (table) {
    sql += ' AND UPPER(table_code) = ?';
    params.push(table.trim().toUpperCase());
  }
  if (status && status !== 'all') {
    sql += ' AND order_status = ?';
    params.push(status);
  }
  if (paymentStatus && paymentStatus !== 'all') {
    sql += ' AND payment_status = ?';
    params.push(paymentStatus);
  }
  if (search && search.trim()) {
    sql += ' AND (UPPER(order_code) LIKE ? OR UPPER(table_code) LIKE ?)';
    const kw = `%${search.trim().toUpperCase()}%`;
    params.push(kw, kw);
  }
  if (activeOnly === 'true') {
    sql += ' AND session_closed = 0';
  }

  sql += ' ORDER BY id DESC LIMIT 150';
  const orders = db.prepare(sql).all(...params);
  res.json(attachItems(orders));
});

// POST /api/orders
router.post('/', (req, res) => {
  const { table_code, items, customer_note = '' } = req.body;

  if (!table_code) {
    return res.status(400).json({ error: 'กรุณาระบุเลขโต๊ะก่อนสั่งอาหาร' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการ' });
  }

  const normalizedCode = table_code.trim().toUpperCase();
  const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(normalizedCode);
  if (!table) {
    return res.status(404).json({ error: `ไม่พบโต๊ะหมายเลข ${normalizedCode}` });
  }

  const settings = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
  if (!settings.is_open) {
    return res.status(400).json({ error: 'ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว' });
  }

  const getMenu = db.prepare('SELECT * FROM menu_items WHERE id = ?');
  const validatedItems = [];
  let subtotal = 0;

  for (const reqItem of items) {
    const menuItem = getMenu.get(Number(reqItem.menu_item_id));
    if (!menuItem) {
      return res.status(400).json({ error: `ไม่พบเมนูรหัส ${reqItem.menu_item_id}` });
    }
    if (!menuItem.is_available) {
      return res.status(400).json({ error: `ขออภัย เมนู "${menuItem.name}" หมดชั่วคราว` });
    }

    const quantity = Math.max(1, Number(reqItem.quantity) || 1);
    const selectedOptions = Array.isArray(reqItem.selected_options) ? reqItem.selected_options : [];

    // Validate option prices against menu options_json
    let optionGroups = [];
    try {
      optionGroups = JSON.parse(menuItem.options_json || '[]');
    } catch {
      optionGroups = [];
    }

    let optionsExtraPrice = 0;
    const sanitizedOptions = [];
    for (const opt of selectedOptions) {
      let matchedPrice = 0;
      for (const group of optionGroups) {
        const found = (group.choices || []).find((c) => c.label === opt.label);
        if (found) {
          matchedPrice = Number(found.price) || 0;
          break;
        }
      }
      optionsExtraPrice += matchedPrice;
      sanitizedOptions.push({
        group: opt.group || '',
        label: opt.label,
        price: matchedPrice,
      });
    }

    const unitPrice = Number(menuItem.price) + optionsExtraPrice;
    subtotal += unitPrice * quantity;

    validatedItems.push({
      menu_item_id: menuItem.id,
      item_name: menuItem.name,
      unit_price: unitPrice,
      quantity,
      selected_options_json: JSON.stringify(sanitizedOptions),
      item_note: String(reqItem.item_note || '').trim(),
    });
  }

  const serviceCharge = Number(((subtotal * settings.service_charge_rate) / 100).toFixed(2));
  const vatAmount = Number((((subtotal + serviceCharge) * settings.vat_rate) / 100).toFixed(2));
  const totalAmount = Number((subtotal + serviceCharge + vatAmount).toFixed(2));

  const lastRoundRow = db
    .prepare(
      `SELECT COALESCE(MAX(round_number), 0) AS max_round
       FROM orders
       WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'`
    )
    .get(table.table_code);
  const roundNumber = Number(lastRoundRow.max_round) + 1;

  const totalOrderCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt + 1;
  const orderCode = `ORD-${String(totalOrderCount).padStart(4, '0')}`;

  const orderRes = db
    .prepare(`
      INSERT INTO orders (
        order_code, table_id, table_code, round_number,
        subtotal, service_charge, vat_amount, total_amount,
        payment_method, payment_status, order_status, customer_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', 'pending', 'received', ?)
    `)
    .run(
      orderCode,
      table.id,
      table.table_code,
      roundNumber,
      subtotal,
      serviceCharge,
      vatAmount,
      totalAmount,
      String(customer_note).trim()
    );

  const orderId = Number(orderRes.lastInsertRowid);
  const insertItem = db.prepare(`
    INSERT INTO order_items (
      order_id, menu_item_id, item_name, unit_price, quantity, selected_options_json, item_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const it of validatedItems) {
    insertItem.run(
      orderId,
      it.menu_item_id,
      it.item_name,
      it.unit_price,
      it.quantity,
      it.selected_options_json,
      it.item_note
    );
  }

  db.prepare(`UPDATE tables SET status = 'occupied' WHERE id = ?`).run(table.id);

  const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  res.status(201).json(attachItems([createdOrder])[0]);
});

// PATCH /api/orders/:id/status (Staff only + Audit Log)
router.patch('/:id/status', requireStaffAuth(['owner', 'staff', 'kitchen']), (req, res) => {
  const id = Number(req.params.id);
  const { order_status, payment_status } = req.body;
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบออเดอร์' });

  const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
  if (order_status && !allowedStatuses.includes(order_status)) {
    return res.status(400).json({ error: 'สถานะออเดอร์ไม่ถูกต้อง' });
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
      req.staff.display_name,
      req.staff.role
    );
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json(attachItems([updated])[0]);
});

module.exports = router;
