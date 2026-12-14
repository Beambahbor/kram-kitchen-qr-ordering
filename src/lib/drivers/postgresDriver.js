import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { hashPin, verifyPin } from '../staffAuth';
import {
  DEFAULT_RESTAURANT,
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_TABLES,
  DEFAULT_STAFF,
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

function getSql() {
  const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connStr) {
    throw new StoreError('ยังไม่ได้กำหนดค่า DATABASE_URL สำหรับฐานข้อมูล Postgres', 500);
  }
  if (!globalThis.__sailomNeonSql) {
    globalThis.__sailomNeonSql = neon(connStr);
  }
  return globalThis.__sailomNeonSql;
}

async function ensurePostgresReady() {
  if (globalThis.__sailomPgReady) return getSql();
  if (!globalThis.__sailomPgReadyPromise) {
    globalThis.__sailomPgReadyPromise = (async () => {
      const sql = getSql();
      await sql.query(`
        CREATE TABLE IF NOT EXISTS restaurant_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          name TEXT NOT NULL,
          tagline TEXT NOT NULL,
          service_charge_rate DOUBLE PRECISION NOT NULL DEFAULT 10,
          vat_rate DOUBLE PRECISION NOT NULL DEFAULT 7,
          is_open BOOLEAN NOT NULL DEFAULT TRUE
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS categories (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          sort_order INTEGER NOT NULL DEFAULT 0
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS menu_items (
          id SERIAL PRIMARY KEY,
          category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          price DOUBLE PRECISION NOT NULL,
          image_url TEXT NOT NULL DEFAULT '',
          is_popular BOOLEAN NOT NULL DEFAULT FALSE,
          is_spicy BOOLEAN NOT NULL DEFAULT FALSE,
          is_available BOOLEAN NOT NULL DEFAULT TRUE,
          options_json TEXT NOT NULL DEFAULT '[]'
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS tables (
          id SERIAL PRIMARY KEY,
          table_code TEXT NOT NULL UNIQUE,
          zone TEXT NOT NULL DEFAULT 'โซนหลัก',
          seats INTEGER NOT NULL DEFAULT 4,
          status TEXT NOT NULL DEFAULT 'available',
          qr_token TEXT NOT NULL DEFAULT '',
          qr_updated_at TEXT NOT NULL DEFAULT ''
        )
      `);
      await sql.query(`ALTER TABLE tables ADD COLUMN IF NOT EXISTS qr_token TEXT NOT NULL DEFAULT ''`);
      await sql.query(`ALTER TABLE tables ADD COLUMN IF NOT EXISTS qr_updated_at TEXT NOT NULL DEFAULT ''`);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          order_code TEXT NOT NULL UNIQUE,
          table_id INTEGER NOT NULL REFERENCES tables(id),
          table_code TEXT NOT NULL,
          round_number INTEGER NOT NULL DEFAULT 1,
          subtotal DOUBLE PRECISION NOT NULL DEFAULT 0,
          service_charge DOUBLE PRECISION NOT NULL DEFAULT 0,
          vat_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          total_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          payment_method TEXT NOT NULL DEFAULT 'unpaid',
          payment_status TEXT NOT NULL DEFAULT 'pending',
          order_status TEXT NOT NULL DEFAULT 'received',
          customer_note TEXT NOT NULL DEFAULT '',
          session_closed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id SERIAL PRIMARY KEY,
          order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
          item_name TEXT NOT NULL,
          unit_price DOUBLE PRECISION NOT NULL,
          quantity INTEGER NOT NULL DEFAULT 1,
          selected_options_json TEXT NOT NULL DEFAULT '[]',
          item_note TEXT NOT NULL DEFAULT ''
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS service_calls (
          id SERIAL PRIMARY KEY,
          table_code TEXT NOT NULL,
          request_type TEXT NOT NULL,
          note TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS staff_users (
          id SERIAL PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'staff',
          pin_hash TEXT NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TEXT NOT NULL
        )
      `);
      await sql.query(`
        CREATE TABLE IF NOT EXISTS order_audit_logs (
          id SERIAL PRIMARY KEY,
          order_id INTEGER NOT NULL,
          order_code TEXT NOT NULL,
          table_code TEXT NOT NULL,
          action TEXT NOT NULL,
          from_status TEXT NOT NULL DEFAULT '',
          to_status TEXT NOT NULL DEFAULT '',
          staff_name TEXT NOT NULL DEFAULT 'ระบบ',
          staff_role TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        )
      `);

      // Seed restaurant_settings
      await sql.query(
        `INSERT INTO restaurant_settings (id, name, tagline, service_charge_rate, vat_rate, is_open)
         VALUES (1, $1, $2, $3, $4, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [
          DEFAULT_RESTAURANT.name,
          DEFAULT_RESTAURANT.tagline,
          DEFAULT_RESTAURANT.service_charge_rate,
          DEFAULT_RESTAURANT.vat_rate,
        ]
      );

      // Seed categories & menu_items if empty
      const catCountRows = await sql.query('SELECT COUNT(*)::int AS cnt FROM categories');
      if (Number(catCountRows[0]?.cnt || 0) === 0) {
        const catMap = {};
        for (const cat of DEFAULT_CATEGORIES) {
          const inserted = await sql.query(
            `INSERT INTO categories (name, slug, sort_order)
             VALUES ($1, $2, $3)
             ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
             RETURNING id`,
            [cat.name, cat.slug, cat.sort_order]
          );
          catMap[cat.slug] = Number(inserted[0].id);
        }

        const itemCountRows = await sql.query('SELECT COUNT(*)::int AS cnt FROM menu_items');
        if (Number(itemCountRows[0]?.cnt || 0) === 0) {
          for (const item of DEFAULT_MENU_ITEMS) {
            await sql.query(
              `INSERT INTO menu_items (
                category_id, name, description, price, image_url,
                is_popular, is_spicy, is_available, options_json
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8)`,
              [
                catMap[item.category],
                item.name,
                item.description,
                item.price,
                item.image_url,
                Boolean(item.is_popular),
                Boolean(item.is_spicy),
                JSON.stringify(item.options || []),
              ]
            );
          }
        }
      }

      // Seed tables if empty
      const tableCountRows = await sql.query('SELECT COUNT(*)::int AS cnt FROM tables');
      if (Number(tableCountRows[0]?.cnt || 0) === 0) {
        for (const t of DEFAULT_TABLES) {
          await sql.query(
            `INSERT INTO tables (table_code, zone, seats, status)
             VALUES ($1, $2, $3, 'available')
             ON CONFLICT (table_code) DO NOTHING`,
            [t.table_code, t.zone, t.seats]
          );
        }
      }

      // Seed staff_users if empty
      const staffCountRows = await sql.query('SELECT COUNT(*)::int AS cnt FROM staff_users');
      if (Number(staffCountRows[0]?.cnt || 0) === 0) {
        const ts = nowIso();
        for (const s of DEFAULT_STAFF) {
          await sql.query(
            `INSERT INTO staff_users (username, display_name, role, pin_hash, is_active, created_at)
             VALUES ($1, $2, $3, $4, TRUE, $5)
             ON CONFLICT (username) DO NOTHING`,
            [s.username, s.display_name, s.role, hashPin(s.pin), ts]
          );
        }
      }

      globalThis.__sailomPgReady = true;
      return sql;
    })().catch((err) => {
      globalThis.__sailomPgReadyPromise = null;
      throw err;
    });
  }
  return globalThis.__sailomPgReadyPromise;
}

async function attachOrderItemsPg(sql, orders) {
  if (!orders.length) return [];
  const ids = orders.map((o) => Number(o.id));
  const items = await sql.query(
    `SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id ASC`,
    [ids]
  );
  const byOrder = new Map();
  for (const it of items) {
    const oid = Number(it.order_id);
    if (!byOrder.has(oid)) byOrder.set(oid, []);
    byOrder.get(oid).push(it);
  }
  return orders.map((o) => normalizeOrder(o, byOrder.get(Number(o.id)) || []));
}

export const postgresDriver = {
  backend: 'postgres',

  async getRestaurant() {
    const sql = await ensurePostgresReady();
    const rows = await sql.query('SELECT * FROM restaurant_settings WHERE id = 1');
    const s = rows[0] || DEFAULT_RESTAURANT;
    return {
      id: 1,
      name: s.name,
      tagline: s.tagline,
      service_charge_rate: Number(s.service_charge_rate),
      vat_rate: Number(s.vat_rate),
      is_open: Boolean(s.is_open),
    };
  },

  async updateRestaurant(patch) {
    const sql = await ensurePostgresReady();
    const cur = await this.getRestaurant();
    const rows = await sql.query(
      `UPDATE restaurant_settings
       SET name = $1, tagline = $2, service_charge_rate = $3, vat_rate = $4, is_open = $5
       WHERE id = 1
       RETURNING *`,
      [
        patch.name !== undefined ? String(patch.name) : cur.name,
        patch.tagline !== undefined ? String(patch.tagline) : cur.tagline,
        patch.service_charge_rate !== undefined
          ? Number(patch.service_charge_rate)
          : cur.service_charge_rate,
        patch.vat_rate !== undefined ? Number(patch.vat_rate) : cur.vat_rate,
        patch.is_open !== undefined ? Boolean(patch.is_open) : cur.is_open,
      ]
    );
    const s = rows[0];
    return {
      ...s,
      service_charge_rate: Number(s.service_charge_rate),
      vat_rate: Number(s.vat_rate),
      is_open: Boolean(s.is_open),
    };
  },

  async getMenu({ category, search, includeUnavailable } = {}) {
    const sql = await ensurePostgresReady();
    const categories = await sql.query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC');

    let q = `
      SELECT m.*, c.name AS category_name, c.slug AS category_slug
      FROM menu_items m
      JOIN categories c ON c.id = m.category_id
      WHERE 1=1
    `;
    const params = [];

    if (category && category !== 'all') {
      params.push(category);
      q += ` AND (c.slug = $${params.length} OR CAST(c.id AS TEXT) = $${params.length})`;
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      q += ` AND (m.name ILIKE $${params.length} OR m.description ILIKE $${params.length})`;
    }
    if (includeUnavailable === 'false') {
      q += ' AND m.is_available = TRUE';
    }

    q += ' ORDER BY m.is_popular DESC, c.sort_order ASC, m.id ASC';
    const items = (await sql.query(q, params)).map(normalizeMenuItem);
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
    const sql = await ensurePostgresReady();
    const inserted = await sql.query(
      `INSERT INTO menu_items (
        category_id, name, description, price, image_url,
        is_popular, is_spicy, is_available, options_json
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        Number(category_id),
        String(name).trim(),
        String(description).trim(),
        Number(price),
        String(image_url).trim(),
        Boolean(is_popular),
        Boolean(is_spicy),
        Boolean(is_available),
        JSON.stringify(Array.isArray(options) ? options : []),
      ]
    );
    const rows = await sql.query(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = $1`,
      [Number(inserted[0].id)]
    );
    return normalizeMenuItem(rows[0]);
  },

  async updateMenuItem(id, payload) {
    const numId = Number(id);
    const sql = await ensurePostgresReady();
    const existingRows = await sql.query('SELECT * FROM menu_items WHERE id = $1', [numId]);
    const existing = existingRows[0];
    if (!existing) throw new StoreError('ไม่พบเมนูที่ต้องการแก้ไข', 404);

    await sql.query(
      `UPDATE menu_items
       SET category_id = $1, name = $2, description = $3, price = $4, image_url = $5,
           is_popular = $6, is_spicy = $7, is_available = $8, options_json = $9
       WHERE id = $10`,
      [
        payload.category_id !== undefined ? Number(payload.category_id) : existing.category_id,
        payload.name !== undefined ? String(payload.name).trim() : existing.name,
        payload.description !== undefined ? String(payload.description).trim() : existing.description,
        payload.price !== undefined ? Number(payload.price) : existing.price,
        payload.image_url !== undefined ? String(payload.image_url).trim() : existing.image_url,
        payload.is_popular !== undefined ? Boolean(payload.is_popular) : Boolean(existing.is_popular),
        payload.is_spicy !== undefined ? Boolean(payload.is_spicy) : Boolean(existing.is_spicy),
        payload.is_available !== undefined
          ? Boolean(payload.is_available)
          : Boolean(existing.is_available),
        payload.options !== undefined ? JSON.stringify(payload.options) : existing.options_json,
        numId,
      ]
    );
    const rows = await sql.query(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = $1`,
      [numId]
    );
    return normalizeMenuItem(rows[0]);
  },

  async toggleMenuAvailability(id, isAvailable) {
    const numId = Number(id);
    const sql = await ensurePostgresReady();
    const existingRows = await sql.query('SELECT * FROM menu_items WHERE id = $1', [numId]);
    const existing = existingRows[0];
    if (!existing) throw new StoreError('ไม่พบเมนู', 404);

    const nextVal = isAvailable !== undefined ? Boolean(isAvailable) : !existing.is_available;
    await sql.query('UPDATE menu_items SET is_available = $1 WHERE id = $2', [nextVal, numId]);
    const rows = await sql.query(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = $1`,
      [numId]
    );
    return normalizeMenuItem(rows[0]);
  },

  async deleteMenuItem(id) {
    const numId = Number(id);
    const sql = await ensurePostgresReady();
    const deleted = await sql.query('DELETE FROM menu_items WHERE id = $1 RETURNING id', [numId]);
    if (!deleted.length) throw new StoreError('ไม่พบเมนู', 404);
    return { deleted: true, id: numId };
  },

  async getTables({ includeTokens = false } = {}) {
    const sql = await ensurePostgresReady();
    const missing = await sql.query(`SELECT id FROM tables WHERE qr_token = '' OR qr_token IS NULL`);
    if (missing.length > 0) {
      const ts = nowIso();
      for (const row of missing) {
        await sql.query(`UPDATE tables SET qr_token = $1, qr_updated_at = $2 WHERE id = $3`, [
          generateQrToken(),
          ts,
          row.id,
        ]);
      }
    }
    const rows = await sql.query(`
      SELECT
        t.*,
        COALESCE(o.order_count, 0)::int AS order_count,
        COALESCE(o.active_total, 0)::float8 AS active_total,
        COALESCE(o.unpaid_total, 0)::float8 AS unpaid_total
      FROM tables t
      LEFT JOIN (
        SELECT
          table_code,
          COUNT(*) AS order_count,
          COALESCE(SUM(total_amount), 0) AS active_total,
          COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN total_amount ELSE 0 END), 0) AS unpaid_total
        FROM orders
        WHERE session_closed = FALSE AND order_status != 'cancelled'
        GROUP BY table_code
      ) o ON o.table_code = t.table_code
      ORDER BY t.table_code ASC
    `);
    return rows.map((r) => {
      const enriched = {
        id: Number(r.id),
        table_code: r.table_code,
        zone: r.zone,
        seats: Number(r.seats),
        status: r.status,
        qr_token: r.qr_token || '',
        qr_updated_at: r.qr_updated_at || '',
        order_count: Number(r.order_count),
        active_total: Number(Number(r.active_total).toFixed(2)),
        unpaid_total: Number(Number(r.unpaid_total).toFixed(2)),
      };
      return includeTokens ? enriched : stripTableSecrets(enriched);
    });
  },

  async getTableSession(code, { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sql = await ensurePostgresReady();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      cleanCode,
    ]);
    const table = tableRows[0];
    if (!table) return null;

    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
      if (table.status === 'available') {
        const ts = nowIso();
        await sql.query(`UPDATE tables SET status = 'occupied' WHERE id = $1`, [table.id]);
        await sql.query(
          `INSERT INTO order_audit_logs (order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at)
           VALUES (0, $1, $2, 'table_checked_in', 'available', 'occupied', $3, 'customer', $4)`,
          [`QR-${table.table_code}`, table.table_code, `ลูกค้าสแกน QR โต๊ะ ${table.table_code}`, ts]
        );
        table.status = 'occupied';
      }
    }

    const rawOrders = await sql.query(
      `SELECT * FROM orders
       WHERE table_code = $1 AND session_closed = FALSE AND order_status != 'cancelled'
       ORDER BY round_number ASC, id ASC`,
      [table.table_code]
    );
    const orders = await attachOrderItemsPg(sql, rawOrders);
    const normalizedTable = { ...table, id: Number(table.id), seats: Number(table.seats) };
    return {
      table: bypassAuth ? normalizedTable : stripTableSecrets(normalizedTable),
      orders,
      summary: buildTableSummary(orders),
    };
  },

  async createTable({ table_code, zone = 'โซนหลัก', seats = 4 }) {
    const normalized = String(table_code || '').trim().toUpperCase();
    if (!normalized) throw new StoreError('กรุณาระบุเลขโต๊ะ เช่น A05', 400);
    const sql = await ensurePostgresReady();
    const existing = await sql.query('SELECT id FROM tables WHERE UPPER(table_code) = $1', [
      normalized,
    ]);
    if (existing.length) throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);

    const ts = nowIso();
    const token = generateQrToken();
    const rows = await sql.query(
      `INSERT INTO tables (table_code, zone, seats, status, qr_token, qr_updated_at)
       VALUES ($1, $2, $3, 'available', $4, $5)
       RETURNING *`,
      [normalized, String(zone).trim() || 'โซนหลัก', Math.max(1, Number(seats) || 4), token, ts]
    );
    return { ...rows[0], id: Number(rows[0].id), seats: Number(rows[0].seats) };
  },

  async deleteTable(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sql = await ensurePostgresReady();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      cleanCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError(`ไม่พบโต๊ะ ${cleanCode}`, 404);
    const active = await sql.query(
      `SELECT COUNT(*)::int AS cnt FROM orders
       WHERE table_code = $1 AND session_closed = FALSE AND order_status != 'cancelled'`,
      [table.table_code]
    );
    if (table.status !== 'available' || Number(active[0]?.cnt || 0) > 0) {
      throw new StoreError(
        `โต๊ะ ${table.table_code} กำลังมีลูกค้าหรือบิลค้างอยู่ กรุณาเช็คบิลและเคลียร์โต๊ะก่อนลบครับ`,
        400
      );
    }
    try {
      await sql.query('DELETE FROM tables WHERE id = $1', [table.id]);
    } catch {
      throw new StoreError(
        `ไม่สามารถลบโต๊ะ ${table.table_code} ได้เนื่องจากมีประวัติออเดอร์อ้างอิงอยู่`,
        400
      );
    }
    return { deleted: true, table_code: table.table_code };
  },

  async rotateTableQr(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sql = await ensurePostgresReady();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      cleanCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    const ts = nowIso();
    const nextToken = generateQrToken();
    await sql.query('UPDATE tables SET qr_token = $1, qr_updated_at = $2 WHERE id = $3', [
      nextToken,
      ts,
      table.id,
    ]);
    return { table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async payTableBill(code, payment_method = 'promptpay', { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sql = await ensurePostgresReady();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      cleanCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
    }

    const unpaid = await sql.query(
      `SELECT id, total_amount FROM orders
       WHERE table_code = $1 AND session_closed = FALSE AND order_status != 'cancelled' AND payment_status != 'paid'`,
      [table.table_code]
    );
    if (!unpaid.length) throw new StoreError('ไม่มีรายการค้างชำระสำหรับโต๊ะนี้', 400);

    const isCash = payment_method === 'cash';
    const nextPayStatus = isCash ? 'pending' : 'paid';
    const nextTableStatus = isCash ? 'billing' : 'occupied';
    const ts = nowIso();
    const nextToken = generateQrToken();

    await sql.query(
      `UPDATE orders
       SET payment_method = $1, payment_status = $2, updated_at = $3
       WHERE table_code = $4 AND session_closed = FALSE AND order_status != 'cancelled' AND payment_status != 'paid'`,
      [payment_method, nextPayStatus, ts, table.table_code]
    );
    await sql.query(
      'UPDATE tables SET status = $1, qr_token = $2, qr_updated_at = $3 WHERE id = $4',
      [nextTableStatus, nextToken, ts, table.id]
    );

    if (isCash) {
      await sql.query(
        `INSERT INTO service_calls (table_code, request_type, note, status, created_at)
         VALUES ($1, 'check_bill', 'ลูกค้าเลือกชำระเงินสดที่เคาน์เตอร์/โต๊ะ', 'pending', $2)`,
        [table.table_code, ts]
      );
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

  async clearTable(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const sql = await ensurePostgresReady();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      cleanCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);

    const ts = nowIso();
    const nextToken = generateQrToken();
    await sql.query(
      `UPDATE orders
       SET session_closed = TRUE,
           payment_status = CASE WHEN order_status != 'cancelled' THEN 'paid' ELSE payment_status END,
           order_status = CASE WHEN order_status NOT IN ('served', 'cancelled') THEN 'served' ELSE order_status END,
           updated_at = $1
       WHERE table_code = $2 AND session_closed = FALSE`,
      [ts, table.table_code]
    );
    await sql.query(
      `UPDATE service_calls SET status = 'resolved' WHERE table_code = $1 AND status = 'pending'`,
      [table.table_code]
    );
    await sql.query(
      `UPDATE tables SET status = 'available', qr_token = $1, qr_updated_at = $2 WHERE id = $3`,
      [nextToken, ts, table.id]
    );
    return { cleared: true, table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async getOrders({ table, status, paymentStatus, search, activeOnly } = {}) {
    const sql = await ensurePostgresReady();
    let q = 'SELECT * FROM orders WHERE 1=1';
    const params = [];

    if (table) {
      params.push(String(table).trim().toUpperCase());
      q += ` AND UPPER(table_code) = $${params.length}`;
    }
    if (status && status !== 'all') {
      params.push(status);
      q += ` AND order_status = $${params.length}`;
    }
    if (paymentStatus && paymentStatus !== 'all') {
      params.push(paymentStatus);
      q += ` AND payment_status = $${params.length}`;
    }
    if (search && search.trim()) {
      params.push(`%${search.trim().toUpperCase()}%`);
      q += ` AND (UPPER(order_code) LIKE $${params.length} OR UPPER(table_code) LIKE $${params.length})`;
    }
    if (activeOnly === 'true' || activeOnly === true) {
      q += ' AND session_closed = FALSE';
    }

    q += ' ORDER BY id DESC LIMIT 150';
    const rows = await sql.query(q, params);
    return attachOrderItemsPg(sql, rows);
  },

  async createOrder({ table_code, qr_token, items, customer_note = '' }) {
    if (!table_code) throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนสั่งอาหาร', 400);
    const sql = await ensurePostgresReady();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      normalizedCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    assertValidQrToken(table, qr_token);

    const settings = await this.getRestaurant();
    if (!settings.is_open) throw new StoreError('ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว', 400);

    const menuRows = (await sql.query('SELECT * FROM menu_items')).map(normalizeMenuItem);
    const menuById = new Map(menuRows.map((m) => [m.id, m]));
    const { validatedItems, subtotal, serviceCharge, vatAmount, totalAmount } =
      validateAndBuildOrderItems(menuById, items, settings);

    const roundRows = await sql.query(
      `SELECT COALESCE(MAX(round_number), 0)::int AS max_round
       FROM orders
       WHERE table_code = $1 AND session_closed = FALSE AND order_status != 'cancelled'`,
      [table.table_code]
    );
    const roundNumber = Number(roundRows[0]?.max_round || 0) + 1;
    const tmpCode = `TMP-${crypto.randomUUID().slice(0, 8)}`;
    const ts = nowIso();

    const inserted = await sql.query(
      `INSERT INTO orders (
        order_code, table_id, table_code, round_number,
        subtotal, service_charge, vat_amount, total_amount,
        payment_method, payment_status, order_status, customer_note,
        session_closed, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'unpaid', 'pending', 'received', $9, FALSE, $10, $11)
      RETURNING id`,
      [
        tmpCode,
        Number(table.id),
        table.table_code,
        roundNumber,
        subtotal,
        serviceCharge,
        vatAmount,
        totalAmount,
        String(customer_note || '').trim(),
        ts,
        ts,
      ]
    );

    const orderId = Number(inserted[0].id);
    const orderCode = formatOrderCode(orderId);
    const updatedOrderRows = await sql.query(
      'UPDATE orders SET order_code = $1 WHERE id = $2 RETURNING *',
      [orderCode, orderId]
    );

    for (const it of validatedItems) {
      await sql.query(
        `INSERT INTO order_items (
          order_id, menu_item_id, item_name, unit_price, quantity, selected_options_json, item_note
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          orderId,
          it.menu_item_id,
          it.item_name,
          it.unit_price,
          it.quantity,
          it.selected_options_json,
          it.item_note,
        ]
      );
    }

    await sql.query(`UPDATE tables SET status = 'occupied' WHERE id = $1`, [table.id]);
    await sql.query(
      `INSERT INTO order_audit_logs (
        order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at
      ) VALUES ($1, $2, $3, 'order_created', '', 'received', $4, 'customer', $5)`,
      [orderId, orderCode, table.table_code, `โต๊ะ ${table.table_code}`, ts]
    );

    return (await attachOrderItemsPg(sql, updatedOrderRows))[0];
  },

  async updateOrderStatus(id, { order_status, payment_status }, staff) {
    const numId = Number(id);
    const sql = await ensurePostgresReady();
    const existingRows = await sql.query('SELECT * FROM orders WHERE id = $1', [numId]);
    const existing = existingRows[0];
    if (!existing) throw new StoreError('ไม่พบออเดอร์', 404);

    const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
    if (order_status && !allowedStatuses.includes(order_status)) {
      throw new StoreError('สถานะออเดอร์ไม่ถูกต้อง', 400);
    }

    const nextStatus = order_status || existing.order_status;
    const nextPayment = payment_status || existing.payment_status;
    const ts = nowIso();

    const updatedRows = await sql.query(
      `UPDATE orders SET order_status = $1, payment_status = $2, updated_at = $3 WHERE id = $4 RETURNING *`,
      [nextStatus, nextPayment, ts, numId]
    );

    if (nextStatus !== existing.order_status) {
      await sql.query(
        `INSERT INTO order_audit_logs (
          order_id, order_code, table_code, action, from_status, to_status, staff_name, staff_role, created_at
        ) VALUES ($1, $2, $3, 'status_change', $4, $5, $6, $7, $8)`,
        [
          existing.id,
          existing.order_code,
          existing.table_code,
          existing.order_status,
          nextStatus,
          staff?.display_name || 'ระบบ',
          staff?.role || '',
          ts,
        ]
      );
    }

    return (await attachOrderItemsPg(sql, updatedRows))[0];
  },

  async getServiceCalls(status = 'pending') {
    const sql = await ensurePostgresReady();
    if (status && status !== 'all') {
      return sql.query(
        'SELECT * FROM service_calls WHERE status = $1 ORDER BY id DESC LIMIT 50',
        [status]
      );
    }
    return sql.query('SELECT * FROM service_calls ORDER BY id DESC LIMIT 50');
  },

  async createServiceCall({ table_code, qr_token, request_type = 'call_staff', note = '' }) {
    if (!table_code) throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนเรียกพนักงาน', 400);
    const sql = await ensurePostgresReady();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const tableRows = await sql.query('SELECT * FROM tables WHERE UPPER(table_code) = $1', [
      normalizedCode,
    ]);
    const table = tableRows[0];
    if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    assertValidQrToken(table, qr_token);
    const ts = nowIso();
    const rows = await sql.query(
      `INSERT INTO service_calls (table_code, request_type, note, status, created_at)
       VALUES ($1, $2, $3, 'pending', $4)
       RETURNING *`,
      [normalizedCode, request_type, String(note || '').trim(), ts]
    );
    if (request_type === 'check_bill') {
      await sql.query(`UPDATE tables SET status = 'billing' WHERE UPPER(table_code) = $1`, [
        normalizedCode,
      ]);
    }
    return rows[0];
  },

  async resolveServiceCall(id) {
    const numId = Number(id);
    const sql = await ensurePostgresReady();
    const rows = await sql.query(
      `UPDATE service_calls SET status = 'resolved' WHERE id = $1 RETURNING *`,
      [numId]
    );
    if (!rows.length) throw new StoreError('ไม่พบรายการเรียกพนักงาน', 404);
    return rows[0];
  },

  async authenticateStaff({ username, pin }) {
    const cleanPin = String(pin || '').trim();
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!cleanPin) throw new StoreError('กรุณากรอกรหัส PIN พนักงาน', 400);

    const sql = await ensurePostgresReady();
    let matched = null;
    if (cleanUser) {
      const rows = await sql.query(
        'SELECT * FROM staff_users WHERE LOWER(username) = $1 AND is_active = TRUE',
        [cleanUser]
      );
      if (rows[0] && verifyPin(cleanPin, rows[0].pin_hash)) matched = rows[0];
    } else {
      const allActive = await sql.query('SELECT * FROM staff_users WHERE is_active = TRUE');
      const matches = allActive.filter((u) => verifyPin(cleanPin, u.pin_hash));
      if (matches.length === 1) {
        matched = matches[0];
      } else if (matches.length > 1) {
        throw new StoreError('พบพนักงานที่ใช้ PIN ซ้ำกัน กรุณาระบุชื่อผู้ใช้ด้วย', 400);
      }
    }
    if (!matched) return null;
    return {
      id: Number(matched.id),
      username: matched.username,
      display_name: matched.display_name,
      role: matched.role,
    };
  },

  async getStaffUsers() {
    const sql = await ensurePostgresReady();
    const rows = await sql.query(
      'SELECT id, username, display_name, role, is_active, created_at FROM staff_users ORDER BY id ASC'
    );
    return rows.map((r) => ({ ...r, id: Number(r.id), is_active: Boolean(r.is_active) }));
  },

  async createStaffUser({ username, display_name, role = 'staff', pin }) {
    const cleanUser = String(username || '').trim();
    const cleanName = String(display_name || '').trim();
    const cleanPin = String(pin || '').trim();

    if (!cleanUser || !/^[a-zA-Z0-9_.-]{2,30}$/.test(cleanUser)) {
      throw new StoreError('ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 2–30 ตัว', 400);
    }
    if (!cleanName) throw new StoreError('กรุณากรอกชื่อแสดงผลของพนักงาน', 400);
    if (!/^\d{4,6}$/.test(cleanPin)) throw new StoreError('รหัส PIN ต้องเป็นตัวเลข 4–6 หลัก', 400);
    if (!['owner', 'staff', 'kitchen'].includes(role)) {
      throw new StoreError('ตำแหน่งงานไม่ถูกต้อง', 400);
    }

    const sql = await ensurePostgresReady();
    const existing = await sql.query('SELECT id FROM staff_users WHERE LOWER(username) = $1', [
      cleanUser.toLowerCase(),
    ]);
    if (existing.length) throw new StoreError(`ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว`, 409);

    const rows = await sql.query(
      `INSERT INTO staff_users (username, display_name, role, pin_hash, is_active, created_at)
       VALUES ($1, $2, $3, $4, TRUE, $5)
       RETURNING id, username, display_name, role, is_active, created_at`,
      [cleanUser, cleanName, role, hashPin(cleanPin), nowIso()]
    );
    return { ...rows[0], id: Number(rows[0].id), is_active: Boolean(rows[0].is_active) };
  },

  async deleteStaffUser(id, actingStaffId) {
    const numId = Number(id);
    if (numId === Number(actingStaffId)) {
      throw new StoreError('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้', 400);
    }
    const sql = await ensurePostgresReady();
    const rows = await sql.query('SELECT * FROM staff_users WHERE id = $1', [numId]);
    const target = rows[0];
    if (!target) throw new StoreError('ไม่พบบัญชีพนักงาน', 404);

    if (target.role === 'owner') {
      const cntRows = await sql.query(
        `SELECT COUNT(*)::int AS cnt FROM staff_users WHERE role = 'owner' AND is_active = TRUE`
      );
      if (Number(cntRows[0]?.cnt || 0) <= 1) {
        throw new StoreError('ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ', 400);
      }
    }
    await sql.query('DELETE FROM staff_users WHERE id = $1', [numId]);
    return { deleted: true, id: numId };
  },

  async getAdminStats() {
    const sql = await ensurePostgresReady();
    const [orders, tables, serviceCalls, settings] = await Promise.all([
      sql.query('SELECT * FROM orders'),
      sql.query('SELECT * FROM tables'),
      sql.query('SELECT * FROM service_calls'),
      this.getRestaurant(),
    ]);
    return computeStatsFromLists({ orders, tables, serviceCalls, settings });
  },

  async getAdminAnalytics() {
    const sql = await ensurePostgresReady();
    const [rawOrders, auditLogs] = await Promise.all([
      sql.query('SELECT * FROM orders ORDER BY id DESC'),
      sql.query('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 30'),
    ]);
    const orders = await attachOrderItemsPg(sql, rawOrders);
    return computeAnalyticsFromLists({ orders, auditLogs });
  },

  async getAdminAuditLogs() {
    const sql = await ensurePostgresReady();
    return sql.query('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 40');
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

    const [historyOrders, analytics, staffUsers] = await Promise.all([
      canManageTables ? this.getOrders({ status: historyStatus, search: historySearch }) : [],
      canManageTables ? this.getAdminAnalytics() : null,
      isOwner ? this.getStaffUsers() : [],
    ]);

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
      storageBackend: 'postgres',
      serverTime: nowIso(),
    };
  },
};
