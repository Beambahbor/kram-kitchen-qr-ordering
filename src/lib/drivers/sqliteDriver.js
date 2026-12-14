import { getDb } from '../db';
import { hashPin, verifyPin } from '../staffAuth';
import {
  buildTableSummary,
  computeStatsFromLists,
  computeAnalyticsFromLists,
  nowIso,
} from '../seedData';
import {
  StoreError,
  normalizeMenuItem,
  normalizeOrder,
  validateAndBuildOrderItems,
  formatOrderCode,
  generateQrToken,
  assertValidQrToken,
  stripTableSecrets,
} from '../storeHelpers';

function attachOrders(db, rows) {
  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  return rows.map((o) => normalizeOrder(o, getItems.all(o.id)));
}

export const sqliteDriver = {
  backend: 'sqlite',

  async getRestaurant() {
    const db = getDb();
    const settings = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
    return {
      ...settings,
      service_charge_rate: Number(settings.service_charge_rate),
      vat_rate: Number(settings.vat_rate),
      is_open: Boolean(settings.is_open),
    };
  },

  async updateRestaurant(patch) {
    const db = getDb();
    const cur = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
    db.prepare(`
      UPDATE restaurant_settings
      SET name = ?, tagline = ?, service_charge_rate = ?, vat_rate = ?, is_open = ?
      WHERE id = 1
    `).run(
      patch.name !== undefined ? String(patch.name) : cur.name,
      patch.tagline !== undefined ? String(patch.tagline) : cur.tagline,
      patch.service_charge_rate !== undefined
        ? Number(patch.service_charge_rate)
        : cur.service_charge_rate,
      patch.vat_rate !== undefined ? Number(patch.vat_rate) : cur.vat_rate,
      patch.is_open !== undefined ? (patch.is_open ? 1 : 0) : cur.is_open
    );
    return this.getRestaurant();
  },

  async getMenu({ category, search, includeUnavailable } = {}) {
    const db = getDb();
    const categories = db
      .prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC')
      .all();

    let sql = `
      SELECT m.*, c.name AS category_name, c.slug AS category_slug
      FROM menu_items m
      JOIN categories c ON c.id = m.category_id
      WHERE 1=1
    `;
    const params = [];

    if (category && category !== 'all') {
      sql += ' AND (c.slug = ? OR CAST(c.id AS TEXT) = ?)';
      params.push(category, category);
    }
    if (search && search.trim()) {
      sql += ' AND (m.name LIKE ? OR m.description LIKE ?)';
      const kw = `%${search.trim()}%`;
      params.push(kw, kw);
    }
    if (includeUnavailable === 'false') {
      sql += ' AND m.is_available = 1';
    }

    sql += ' ORDER BY m.is_popular DESC, c.sort_order ASC, m.id ASC';
    const items = db.prepare(sql).all(...params).map(normalizeMenuItem);
    return { categories, items };
  },

  async createMenuItem(payload) {
    const {
      category_id,
      name,
      description = '',
      price,
      image_url = '',
      is_popular = false,
      is_spicy = false,
      is_available = true,
      options = [],
    } = payload;

    if (!category_id || !name || price === undefined || Number(price) < 0) {
      throw new StoreError('กรุณากรอกชื่อเมนู หมวดหมู่ และราคาให้ถูกต้อง', 400);
    }

    const db = getDb();
    const result = db
      .prepare(`
        INSERT INTO menu_items (
          category_id, name, description, price, image_url,
          is_popular, is_spicy, is_available, options_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        Number(category_id),
        String(name).trim(),
        String(description).trim(),
        Number(price),
        String(image_url).trim(),
        is_popular ? 1 : 0,
        is_spicy ? 1 : 0,
        is_available ? 1 : 0,
        JSON.stringify(Array.isArray(options) ? options : [])
      );

    const created = db
      .prepare(
        `SELECT m.*, c.name AS category_name, c.slug AS category_slug
         FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    return normalizeMenuItem(created);
  },

  async updateMenuItem(id, payload) {
    const numId = Number(id);
    const db = getDb();
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(numId);
    if (!existing) {
      throw new StoreError('ไม่พบเมนูที่ต้องการแก้ไข', 404);
    }

    db.prepare(`
      UPDATE menu_items
      SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
          is_popular = ?, is_spicy = ?, is_available = ?, options_json = ?
      WHERE id = ?
    `).run(
      payload.category_id !== undefined ? Number(payload.category_id) : existing.category_id,
      payload.name !== undefined ? String(payload.name).trim() : existing.name,
      payload.description !== undefined ? String(payload.description).trim() : existing.description,
      payload.price !== undefined ? Number(payload.price) : existing.price,
      payload.image_url !== undefined ? String(payload.image_url).trim() : existing.image_url,
      payload.is_popular !== undefined ? (payload.is_popular ? 1 : 0) : existing.is_popular,
      payload.is_spicy !== undefined ? (payload.is_spicy ? 1 : 0) : existing.is_spicy,
      payload.is_available !== undefined ? (payload.is_available ? 1 : 0) : existing.is_available,
      payload.options !== undefined ? JSON.stringify(payload.options) : existing.options_json,
      numId
    );

    const updated = db
      .prepare(
        `SELECT m.*, c.name AS category_name, c.slug AS category_slug
         FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
      )
      .get(numId);
    return normalizeMenuItem(updated);
  },

  async toggleMenuAvailability(id, isAvailable) {
    const numId = Number(id);
    const db = getDb();
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(numId);
    if (!existing) {
      throw new StoreError('ไม่พบเมนู', 404);
    }
    const nextVal =
      isAvailable !== undefined ? (isAvailable ? 1 : 0) : existing.is_available ? 0 : 1;
    db.prepare('UPDATE menu_items SET is_available = ? WHERE id = ?').run(nextVal, numId);

    const updated = db
      .prepare(
        `SELECT m.*, c.name AS category_name, c.slug AS category_slug
         FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
      )
      .get(numId);
    return normalizeMenuItem(updated);
  },

  async deleteMenuItem(id) {
    const numId = Number(id);
    const db = getDb();
    const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(numId);
    if (result.changes === 0) {
      throw new StoreError('ไม่พบเมนู', 404);
    }
    return { deleted: true, id: numId };
  },

  async getTables({ includeTokens = false } = {}) {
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
    return tables.map((t) => {
      const summary = activeOrdersStmt.get(t.table_code);
      const enriched = {
        ...t,
        order_count: Number(summary.order_count),
        active_total: Number(Number(summary.active_total).toFixed(2)),
        unpaid_total: Number(Number(summary.unpaid_total).toFixed(2)),
      };
      return includeTokens ? enriched : stripTableSecrets(enriched);
    });
  },

  async getTableSession(code, { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(cleanCode);
    if (!table) return null;

    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
      if (table.status === 'available') {
        const ts = nowIso();
        db.prepare(`UPDATE tables SET status = 'occupied' WHERE id = ?`).run(table.id);
        db.prepare(
          `INSERT INTO order_audit_logs (order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at)
           VALUES (0, ?, ?, 'table_checked_in', 'available', 'occupied', ?, 'customer', ?)`
        ).run(`QR-${table.table_code}`, table.table_code, `ลูกค้าสแกน QR โต๊ะ ${table.table_code}`, ts);
        table.status = 'occupied';
      }
    }

    const rawOrders = db
      .prepare(
        `SELECT * FROM orders
         WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'
         ORDER BY round_number ASC, id ASC`
      )
      .all(table.table_code);
    const orders = attachOrders(db, rawOrders);
    return {
      table: bypassAuth ? table : stripTableSecrets(table),
      orders,
      summary: buildTableSummary(orders),
    };
  },

  async createTable({ table_code, zone = 'โซนหลัก', seats = 4 }) {
    const normalized = String(table_code || '').trim().toUpperCase();
    if (!normalized) {
      throw new StoreError('กรุณาระบุเลขโต๊ะ เช่น A05', 400);
    }
    const db = getDb();
    const exists = db.prepare('SELECT id FROM tables WHERE UPPER(table_code) = ?').get(normalized);
    if (exists) {
      throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);
    }
    const ts = nowIso();
    const token = generateQrToken();
    const res = db
      .prepare(
        'INSERT INTO tables (table_code, zone, seats, status, qr_token, qr_updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        normalized,
        String(zone).trim() || 'โซนหลัก',
        Math.max(1, Number(seats) || 4),
        'available',
        token,
        ts
      );
    return db.prepare('SELECT * FROM tables WHERE id = ?').get(Number(res.lastInsertRowid));
  },

  async deleteTable(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(cleanCode);
    if (!table) throw new StoreError(`ไม่พบโต๊ะ ${cleanCode}`, 404);
    const active = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM orders
         WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'`
      )
      .get(table.table_code);
    if (table.status !== 'available' || Number(active?.cnt || 0) > 0) {
      throw new StoreError(
        `โต๊ะ ${table.table_code} กำลังมีลูกค้าหรือบิลค้างอยู่ กรุณาเช็คบิลและเคลียร์โต๊ะก่อนลบครับ`,
        400
      );
    }
    db.prepare('PRAGMA foreign_keys = OFF').run();
    try {
      db.prepare('DELETE FROM tables WHERE id = ?').run(table.id);
    } finally {
      db.prepare('PRAGMA foreign_keys = ON').run();
    }
    return { deleted: true, table_code: table.table_code };
  },

  async rotateTableQr(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(cleanCode);
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    const ts = nowIso();
    const nextToken = generateQrToken();
    db.prepare('UPDATE tables SET qr_token = ?, qr_updated_at = ? WHERE id = ?').run(
      nextToken,
      ts,
      table.id
    );
    db.prepare(
      `INSERT INTO order_audit_logs (order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at)
       VALUES (0, ?, ?, 'qr_rotated', '', ?, ?, ?, ?)`
    ).run(
      `QR-${table.table_code}`,
      table.table_code,
      nextToken.slice(0, 6),
      staff?.display_name || 'ระบบ',
      staff?.role || 'staff',
      ts
    );
    return { table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async payTableBill(code, payment_method = 'promptpay', { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(cleanCode);
    if (!table) {
      throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    }
    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
    }

    const unpaid = db
      .prepare(
        `SELECT id, total_amount FROM orders
         WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled' AND payment_status != 'paid'`
      )
      .all(table.table_code);
    if (unpaid.length === 0) {
      throw new StoreError('ไม่มีรายการค้างชำระสำหรับโต๊ะนี้', 400);
    }

    const isCash = payment_method === 'cash';
    const nextPayStatus = isCash ? 'pending' : 'paid';
    const nextTableStatus = isCash ? 'billing' : 'occupied';
    const ts = nowIso();
    const nextToken = generateQrToken();

    db.prepare(`
      UPDATE orders
      SET payment_method = ?, payment_status = ?, updated_at = ?
      WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled' AND payment_status != 'paid'
    `).run(payment_method, nextPayStatus, ts, table.table_code);

    db.prepare('UPDATE tables SET status = ?, qr_token = ?, qr_updated_at = ? WHERE id = ?').run(
      nextTableStatus,
      nextToken,
      ts,
      table.id
    );

    if (isCash) {
      db.prepare(`
        INSERT INTO service_calls (table_code, request_type, note, status, created_at)
        VALUES (?, 'check_bill', 'ลูกค้าเลือกชำระเงินสดที่เคาน์เตอร์/โต๊ะ', 'pending', ?)
      `).run(table.table_code, ts);
    }

    const totalPaid = Number(
      unpaid.reduce((sum, r) => sum + Number(r.total_amount || 0), 0).toFixed(2)
    );
    return {
      table_code: table.table_code,
      payment_method,
      payment_status: nextPayStatus,
      paid_orders_count: unpaid.length,
      total_amount: totalPaid,
      reference_code: `SAILOM-${Date.now().toString().slice(-6)}`,
      qr_rotated: true,
    };
  },

  async clearTable(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?').get(cleanCode);
    if (!table) {
      throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    }
    const ts = nowIso();
    const nextToken = generateQrToken();
    db.prepare(`
      UPDATE orders
      SET session_closed = 1,
          payment_status = CASE WHEN order_status != 'cancelled' THEN 'paid' ELSE payment_status END,
          order_status = CASE WHEN order_status NOT IN ('served', 'cancelled') THEN 'served' ELSE order_status END,
          updated_at = ?
      WHERE table_code = ? AND session_closed = 0
    `).run(ts, table.table_code);

    db.prepare(
      `UPDATE service_calls SET status = 'resolved' WHERE table_code = ? AND status = 'pending'`
    ).run(table.table_code);
    db.prepare(
      `UPDATE tables SET status = 'available', qr_token = ?, qr_updated_at = ? WHERE id = ?`
    ).run(nextToken, ts, table.id);
    db.prepare(
      `INSERT INTO order_audit_logs (order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at)
       VALUES (0, ?, ?, 'qr_rotated_clear', '', ?, ?, ?, ?)`
    ).run(
      `QR-${table.table_code}`,
      table.table_code,
      nextToken.slice(0, 6),
      staff?.display_name || 'ระบบ',
      staff?.role || 'staff',
      ts
    );
    return { cleared: true, table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async getOrders({ table, status, paymentStatus, search, activeOnly } = {}) {
    const db = getDb();
    let sql = 'SELECT * FROM orders WHERE 1=1';
    const params = [];

    if (table) {
      sql += ' AND UPPER(table_code) = ?';
      params.push(String(table).trim().toUpperCase());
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
    if (activeOnly === 'true' || activeOnly === true) {
      sql += ' AND session_closed = 0';
    }

    sql += ' ORDER BY id DESC LIMIT 150';
    const rows = db.prepare(sql).all(...params);
    return attachOrders(db, rows);
  },

  async createOrder({ table_code, qr_token, items, customer_note = '' }) {
    if (!table_code) {
      throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนสั่งอาหาร', 400);
    }
    const db = getDb();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const table = db
      .prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?')
      .get(normalizedCode);
    if (!table) {
      throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    }
    assertValidQrToken(table, qr_token);

    const settings = await this.getRestaurant();
    if (!settings.is_open) {
      throw new StoreError('ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว', 400);
    }

    const allMenu = db.prepare('SELECT * FROM menu_items').all().map(normalizeMenuItem);
    const menuById = new Map(allMenu.map((m) => [m.id, m]));
    const { validatedItems, subtotal, serviceCharge, vatAmount, totalAmount } =
      validateAndBuildOrderItems(menuById, items, settings);

    const lastRoundRow = db
      .prepare(
        `SELECT COALESCE(MAX(round_number), 0) AS max_round
         FROM orders
         WHERE table_code = ? AND session_closed = 0 AND order_status != 'cancelled'`
      )
      .get(table.table_code);
    const roundNumber = Number(lastRoundRow.max_round) + 1;

    const maxIdRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM orders').get();
    const orderCode = formatOrderCode(Number(maxIdRow.max_id) + 1);
    const ts = nowIso();

    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_code, table_id, table_code, round_number,
          subtotal, service_charge, vat_amount, total_amount,
          payment_method, payment_status, order_status, customer_note,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', 'pending', 'received', ?, ?, ?)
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
        String(customer_note || '').trim(),
        ts,
        ts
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
    db.prepare(`
      INSERT INTO order_audit_logs (
        order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at
      ) VALUES (?, ?, ?, 'order_created', '', 'received', ?, 'customer', ?)
    `).run(orderId, orderCode, table.table_code, `โต๊ะ ${table.table_code}`, ts);

    const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    return attachOrders(db, [createdOrder])[0];
  },

  async updateOrderStatus(id, { order_status, payment_status }, staff) {
    const numId = Number(id);
    const db = getDb();
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(numId);
    if (!existing) {
      throw new StoreError('ไม่พบออเดอร์', 404);
    }

    const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
    if (order_status && !allowedStatuses.includes(order_status)) {
      throw new StoreError('สถานะออเดอร์ไม่ถูกต้อง', 400);
    }

    const nextStatus = order_status || existing.order_status;
    const nextPayment = payment_status || existing.payment_status;
    const ts = nowIso();

    db.prepare(`
      UPDATE orders
      SET order_status = ?, payment_status = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStatus, nextPayment, ts, numId);

    if (nextStatus !== existing.order_status) {
      db.prepare(`
        INSERT INTO order_audit_logs (
          order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at
        ) VALUES (?, ?, ?, 'status_change', ?, ?, ?, ?, ?)
      `).run(
        existing.id,
        existing.order_code,
        existing.table_code,
        existing.order_status,
        nextStatus,
        staff?.display_name || 'ระบบ',
        staff?.role || '',
        ts
      );
    }

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(numId);
    return attachOrders(db, [updated])[0];
  },

  async getServiceCalls(status = 'pending') {
    const db = getDb();
    let sql = 'SELECT * FROM service_calls';
    const params = [];
    if (status && status !== 'all') {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY id DESC LIMIT 50';
    return db.prepare(sql).all(...params);
  },

  async createServiceCall({ table_code, qr_token, request_type = 'call_staff', note = '' }) {
    if (!table_code) {
      throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนเรียกพนักงาน', 400);
    }
    const db = getDb();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const table = db
      .prepare('SELECT * FROM tables WHERE UPPER(table_code) = ?')
      .get(normalizedCode);
    if (!table) {
      throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    }
    assertValidQrToken(table, qr_token);
    const ts = nowIso();
    const result = db
      .prepare(
        `INSERT INTO service_calls (table_code, request_type, note, status, created_at)
         VALUES (?, ?, ?, 'pending', ?)`
      )
      .run(normalizedCode, request_type, String(note || '').trim(), ts);

    if (request_type === 'check_bill') {
      db.prepare(`UPDATE tables SET status = 'billing' WHERE UPPER(table_code) = ?`).run(
        normalizedCode
      );
    }
    return db
      .prepare('SELECT * FROM service_calls WHERE id = ?')
      .get(Number(result.lastInsertRowid));
  },

  async resolveServiceCall(id) {
    const numId = Number(id);
    const db = getDb();
    const existing = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(numId);
    if (!existing) {
      throw new StoreError('ไม่พบรายการเรียกพนักงาน', 404);
    }
    db.prepare(`UPDATE service_calls SET status = 'resolved' WHERE id = ?`).run(numId);
    return db.prepare('SELECT * FROM service_calls WHERE id = ?').get(numId);
  },

  async authenticateStaff({ username, pin }) {
    const cleanPin = String(pin || '').trim();
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!cleanPin) {
      throw new StoreError('กรุณากรอกรหัส PIN พนักงาน', 400);
    }
    const db = getDb();
    let matched = null;
    if (cleanUser) {
      const candidate = db
        .prepare('SELECT * FROM staff_users WHERE LOWER(username) = ? AND is_active = 1')
        .get(cleanUser);
      if (candidate && verifyPin(cleanPin, candidate.pin_hash)) {
        matched = candidate;
      }
    } else {
      const allActive = db.prepare('SELECT * FROM staff_users WHERE is_active = 1').all();
      const matches = allActive.filter((u) => verifyPin(cleanPin, u.pin_hash));
      if (matches.length === 1) {
        matched = matches[0];
      } else if (matches.length > 1) {
        throw new StoreError('พบพนักงานที่ใช้ PIN ซ้ำกัน กรุณาระบุชื่อผู้ใช้ด้วย', 400);
      }
    }
    if (!matched) return null;
    return {
      id: matched.id,
      username: matched.username,
      display_name: matched.display_name,
      role: matched.role,
    };
  },

  async getStaffUsers() {
    const db = getDb();
    const rows = db
      .prepare(
        'SELECT id, username, display_name, role, is_active, created_at FROM staff_users ORDER BY id ASC'
      )
      .all();
    return rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }));
  },

  async createStaffUser({ username, display_name, role = 'staff', pin }) {
    const cleanUser = String(username || '').trim();
    const cleanName = String(display_name || '').trim();
    const cleanPin = String(pin || '').trim();

    if (!cleanUser || !/^[a-zA-Z0-9_.-]{2,30}$/.test(cleanUser)) {
      throw new StoreError('ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 2–30 ตัว', 400);
    }
    if (!cleanName) {
      throw new StoreError('กรุณากรอกชื่อแสดงผลของพนักงาน', 400);
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      throw new StoreError('รหัส PIN ต้องเป็นตัวเลข 4–6 หลัก', 400);
    }
    if (!['owner', 'staff', 'kitchen'].includes(role)) {
      throw new StoreError('ตำแหน่งงานไม่ถูกต้อง', 400);
    }

    const db = getDb();
    const exists = db
      .prepare('SELECT id FROM staff_users WHERE LOWER(username) = ?')
      .get(cleanUser.toLowerCase());
    if (exists) {
      throw new StoreError(`ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว`, 409);
    }

    const resInsert = db
      .prepare(
        'INSERT INTO staff_users (username, display_name, role, pin_hash, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
      )
      .run(cleanUser, cleanName, role, hashPin(cleanPin), nowIso());

    const created = db
      .prepare(
        'SELECT id, username, display_name, role, is_active, created_at FROM staff_users WHERE id = ?'
      )
      .get(Number(resInsert.lastInsertRowid));
    return { ...created, is_active: Boolean(created.is_active) };
  },

  async deleteStaffUser(id, actingStaffId) {
    const numId = Number(id);
    if (numId === Number(actingStaffId)) {
      throw new StoreError('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้', 400);
    }
    const db = getDb();
    const target = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(numId);
    if (!target) {
      throw new StoreError('ไม่พบบัญชีพนักงาน', 404);
    }
    if (target.role === 'owner') {
      const ownerCount = db
        .prepare(`SELECT COUNT(*) AS count FROM staff_users WHERE role = 'owner' AND is_active = 1`)
        .get().count;
      if (ownerCount <= 1) {
        throw new StoreError('ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ', 400);
      }
    }
    db.prepare('DELETE FROM staff_users WHERE id = ?').run(numId);
    return { deleted: true, id: numId };
  },

  async getAdminStats() {
    const db = getDb();
    const orders = db.prepare('SELECT * FROM orders').all();
    const tables = db.prepare('SELECT * FROM tables').all();
    const serviceCalls = db.prepare('SELECT * FROM service_calls').all();
    const settings = await this.getRestaurant();
    return computeStatsFromLists({ orders, tables, serviceCalls, settings });
  },

  async getAdminAnalytics() {
    const db = getDb();
    const rawOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
    const orders = attachOrders(db, rawOrders);
    const auditLogs = db
      .prepare('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 30')
      .all();
    return computeAnalyticsFromLists({ orders, auditLogs });
  },

  async getAdminAuditLogs() {
    const db = getDb();
    return db.prepare('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 40').all();
  },

  async getAdminDashboard({ staffRole, historyStatus = 'all', historySearch = '' }) {
    const canManageTables = staffRole === 'owner' || staffRole === 'staff';
    const isOwner = staffRole === 'owner';

    const [stats, activeOrders, serviceCalls, tables, menu, restaurant] = await Promise.all([
      this.getAdminStats(),
      this.getOrders({ activeOnly: true }),
      this.getServiceCalls('pending'),
      this.getTables({ includeTokens: true }),
      this.getMenu(),
      this.getRestaurant(),
    ]);

    const historyOrders = canManageTables
      ? await this.getOrders({ status: historyStatus, search: historySearch })
      : [];
    const analytics = canManageTables ? await this.getAdminAnalytics() : null;
    const staffUsers = isOwner ? await this.getStaffUsers() : [];

    return {
      stats,
      activeOrders,
      serviceCalls,
      tables,
      categories: menu.categories,
      menuItems: menu.items,
      restaurant,
      historyOrders,
      analytics,
      staffUsers,
      storageBackend: 'sqlite',
      serverTime: nowIso(),
    };
  },
};
