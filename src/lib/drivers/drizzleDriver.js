import crypto from 'node:crypto';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { getDb } from '../../db/index.js';
import {
  restaurantSettings,
  categories,
  menuItems,
  tables,
  orders,
  orderItems,
  serviceCalls,
  staffUsers,
  orderAuditLogs,
} from '../../db/schema.js';
import { hashPin, verifyPin } from '../staffAuth.js';
import {
  DEFAULT_RESTAURANT,
  buildTableSummary,
  computeStatsFromLists,
  computeAnalyticsFromLists,
  nowIso,
} from '../seedData.js';
import {
  StoreError,
  normalizeMenuItem,
  normalizeOrder,
  validateAndBuildOrderItems,
  formatOrderCode,
  generateQrToken,
  assertValidQrToken,
  stripTableSecrets,
} from '../storeHelpers.js';

function dbClient() {
  try {
    return getDb();
  } catch (err) {
    throw new StoreError(err.message || 'ไม่สามารถเชื่อมต่อฐานข้อมูล Supabase ได้', 500);
  }
}

async function attachOrderItems(db, orderRows) {
  if (!orderRows.length) return [];
  const ids = orderRows.map((o) => Number(o.id));
  const items = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.order_id, ids))
    .orderBy(asc(orderItems.id));

  const byOrder = new Map();
  for (const it of items) {
    const oid = Number(it.order_id);
    if (!byOrder.has(oid)) byOrder.set(oid, []);
    byOrder.get(oid).push(it);
  }
  return orderRows.map((o) => normalizeOrder(o, byOrder.get(Number(o.id)) || []));
}

async function getMenuItemWithCategory(db, id) {
  const rows = await db
    .select({
      id: menuItems.id,
      category_id: menuItems.category_id,
      name: menuItems.name,
      description: menuItems.description,
      price: menuItems.price,
      image_url: menuItems.image_url,
      is_popular: menuItems.is_popular,
      is_spicy: menuItems.is_spicy,
      is_available: menuItems.is_available,
      options_json: menuItems.options_json,
      category_name: categories.name,
      category_slug: categories.slug,
    })
    .from(menuItems)
    .innerJoin(categories, eq(categories.id, menuItems.category_id))
    .where(eq(menuItems.id, id))
    .limit(1);

  return rows[0] ? normalizeMenuItem(rows[0]) : null;
}

export const drizzleDriver = {
  backend: 'supabase-drizzle',

  async getRestaurant() {
    const db = dbClient();
    const rows = await db
      .select()
      .from(restaurantSettings)
      .where(eq(restaurantSettings.id, 1))
      .limit(1);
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
    const db = dbClient();
    const cur = await this.getRestaurant();
    const nextValues = {
      name: patch.name !== undefined ? String(patch.name) : cur.name,
      tagline: patch.tagline !== undefined ? String(patch.tagline) : cur.tagline,
      service_charge_rate:
        patch.service_charge_rate !== undefined
          ? Number(patch.service_charge_rate)
          : cur.service_charge_rate,
      vat_rate: patch.vat_rate !== undefined ? Number(patch.vat_rate) : cur.vat_rate,
      is_open: patch.is_open !== undefined ? Boolean(patch.is_open) : cur.is_open,
    };

    const [updated] = await db
      .insert(restaurantSettings)
      .values({ id: 1, ...nextValues })
      .onConflictDoUpdate({
        target: restaurantSettings.id,
        set: nextValues,
      })
      .returning();

    return {
      ...updated,
      service_charge_rate: Number(updated.service_charge_rate),
      vat_rate: Number(updated.vat_rate),
      is_open: Boolean(updated.is_open),
    };
  },

  async getMenu({ category, search, includeUnavailable } = {}) {
    const db = dbClient();
    const catRows = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.sort_order), asc(categories.id));

    const conditions = [];
    if (category && category !== 'all') {
      conditions.push(
        or(
          eq(categories.slug, category),
          sql`CAST(${categories.id} AS TEXT) = ${category}`
        )
      );
    }
    if (search && search.trim()) {
      const kw = `%${search.trim()}%`;
      conditions.push(or(ilike(menuItems.name, kw), ilike(menuItems.description, kw)));
    }
    if (includeUnavailable === 'false') {
      conditions.push(eq(menuItems.is_available, true));
    }

    const baseQuery = db
      .select({
        id: menuItems.id,
        category_id: menuItems.category_id,
        name: menuItems.name,
        description: menuItems.description,
        price: menuItems.price,
        image_url: menuItems.image_url,
        is_popular: menuItems.is_popular,
        is_spicy: menuItems.is_spicy,
        is_available: menuItems.is_available,
        options_json: menuItems.options_json,
        category_name: categories.name,
        category_slug: categories.slug,
      })
      .from(menuItems)
      .innerJoin(categories, eq(categories.id, menuItems.category_id));

    const itemRows = await (conditions.length ? baseQuery.where(and(...conditions)) : baseQuery)
      .orderBy(desc(menuItems.is_popular), asc(categories.sort_order), asc(menuItems.id));

    return {
      categories: catRows,
      items: itemRows.map(normalizeMenuItem),
    };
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

    const db = dbClient();
    const [inserted] = await db
      .insert(menuItems)
      .values({
        category_id: Number(category_id),
        name: String(name).trim(),
        description: String(description).trim(),
        price: Number(price),
        image_url: String(image_url).trim(),
        is_popular: Boolean(is_popular),
        is_spicy: Boolean(is_spicy),
        is_available: Boolean(is_available),
        options_json: JSON.stringify(Array.isArray(options) ? options : []),
      })
      .returning({ id: menuItems.id });

    return getMenuItemWithCategory(db, inserted.id);
  },

  async updateMenuItem(id, payload) {
    const numId = Number(id);
    const db = dbClient();
    const [existing] = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.id, numId))
      .limit(1);
    if (!existing) throw new StoreError('ไม่พบเมนูที่ต้องการแก้ไข', 404);

    await db
      .update(menuItems)
      .set({
        category_id:
          payload.category_id !== undefined ? Number(payload.category_id) : existing.category_id,
        name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
        description:
          payload.description !== undefined
            ? String(payload.description).trim()
            : existing.description,
        price: payload.price !== undefined ? Number(payload.price) : existing.price,
        image_url:
          payload.image_url !== undefined ? String(payload.image_url).trim() : existing.image_url,
        is_popular:
          payload.is_popular !== undefined
            ? Boolean(payload.is_popular)
            : Boolean(existing.is_popular),
        is_spicy:
          payload.is_spicy !== undefined ? Boolean(payload.is_spicy) : Boolean(existing.is_spicy),
        is_available:
          payload.is_available !== undefined
            ? Boolean(payload.is_available)
            : Boolean(existing.is_available),
        options_json:
          payload.options !== undefined ? JSON.stringify(payload.options) : existing.options_json,
      })
      .where(eq(menuItems.id, numId));

    return getMenuItemWithCategory(db, numId);
  },

  async toggleMenuAvailability(id, isAvailable) {
    const numId = Number(id);
    const db = dbClient();
    const [existing] = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.id, numId))
      .limit(1);
    if (!existing) throw new StoreError('ไม่พบเมนู', 404);

    const nextVal = isAvailable !== undefined ? Boolean(isAvailable) : !existing.is_available;
    await db.update(menuItems).set({ is_available: nextVal }).where(eq(menuItems.id, numId));

    return getMenuItemWithCategory(db, numId);
  },

  async deleteMenuItem(id) {
    const numId = Number(id);
    const db = dbClient();
    const deleted = await db
      .delete(menuItems)
      .where(eq(menuItems.id, numId))
      .returning({ id: menuItems.id });
    if (!deleted.length) throw new StoreError('ไม่พบเมนู', 404);
    return { deleted: true, id: numId };
  },

  async getTables({ includeTokens = false } = {}) {
    const db = dbClient();

    // Ensure every table has a QR token
    const missing = await db
      .select({ id: tables.id })
      .from(tables)
      .where(or(eq(tables.qr_token, ''), isNull(tables.qr_token)));

    if (missing.length > 0) {
      const ts = nowIso();
      for (const row of missing) {
        await db
          .update(tables)
          .set({ qr_token: generateQrToken(), qr_updated_at: ts })
          .where(eq(tables.id, row.id));
      }
    }

    const [allTables, activeOrderRows] = await Promise.all([
      db.select().from(tables).orderBy(asc(tables.table_code)),
      db
        .select({
          table_code: orders.table_code,
          total_amount: orders.total_amount,
          payment_status: orders.payment_status,
        })
        .from(orders)
        .where(and(eq(orders.session_closed, false), ne(orders.order_status, 'cancelled'))),
    ]);

    const statsByTable = new Map();
    for (const o of activeOrderRows) {
      const cur = statsByTable.get(o.table_code) || {
        order_count: 0,
        active_total: 0,
        unpaid_total: 0,
      };
      const amt = Number(o.total_amount || 0);
      cur.order_count += 1;
      cur.active_total += amt;
      if (o.payment_status === 'pending') {
        cur.unpaid_total += amt;
      }
      statsByTable.set(o.table_code, cur);
    }

    return allTables.map((t) => {
      const s = statsByTable.get(t.table_code) || {
        order_count: 0,
        active_total: 0,
        unpaid_total: 0,
      };
      const enriched = {
        id: Number(t.id),
        table_code: t.table_code,
        zone: t.zone,
        seats: Number(t.seats),
        status: t.status,
        qr_token: t.qr_token || '',
        qr_updated_at: t.qr_updated_at || '',
        order_count: s.order_count,
        active_total: Number(s.active_total.toFixed(2)),
        unpaid_total: Number(s.unpaid_total.toFixed(2)),
      };
      return includeTokens ? enriched : stripTableSecrets(enriched);
    });
  },

  async getTableSession(code, { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = dbClient();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${cleanCode}`)
      .limit(1);
    if (!table) return null;

    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
      if (table.status === 'available') {
        const ts = nowIso();
        await db.transaction(async (tx) => {
          await tx
            .update(tables)
            .set({ status: 'occupied' })
            .where(eq(tables.id, table.id));
          await tx.insert(orderAuditLogs).values({
            order_id: 0,
            order_code: `QR-${table.table_code}`,
            table_code: table.table_code,
            action: 'table_checked_in',
            from_status: 'available',
            to_status: 'occupied',
            staff_name: `ลูกค้าสแกน QR โต๊ะ ${table.table_code}`,
            staff_role: 'customer',
            created_at: ts,
          });
        });
        table.status = 'occupied';
      }
    }

    const rawOrders = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.table_code, table.table_code),
          eq(orders.session_closed, false),
          ne(orders.order_status, 'cancelled')
        )
      )
      .orderBy(asc(orders.round_number), asc(orders.id));

    const enrichedOrders = await attachOrderItems(db, rawOrders);
    const normalizedTable = { ...table, id: Number(table.id), seats: Number(table.seats) };
    return {
      table: bypassAuth ? normalizedTable : stripTableSecrets(normalizedTable),
      orders: enrichedOrders,
      summary: buildTableSummary(enrichedOrders),
    };
  },

  async createTable({ table_code, zone = 'โซนหลัก', seats = 4 }) {
    const normalized = String(table_code || '').trim().toUpperCase();
    if (!normalized) throw new StoreError('กรุณาระบุเลขโต๊ะ เช่น A05', 400);
    const db = dbClient();
    const existing = await db
      .select({ id: tables.id })
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${normalized}`)
      .limit(1);
    if (existing.length) throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);

    const ts = nowIso();
    const token = generateQrToken();
    const [created] = await db
      .insert(tables)
      .values({
        table_code: normalized,
        zone: String(zone).trim() || 'โซนหลัก',
        seats: Math.max(1, Number(seats) || 4),
        status: 'available',
        qr_token: token,
        qr_updated_at: ts,
      })
      .returning();

    return { ...created, id: Number(created.id), seats: Number(created.seats) };
  },

  async rotateTableQr(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = dbClient();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${cleanCode}`)
      .limit(1);
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);

    const ts = nowIso();
    const nextToken = generateQrToken();
    await db.transaction(async (tx) => {
      await tx
        .update(tables)
        .set({ qr_token: nextToken, qr_updated_at: ts })
        .where(eq(tables.id, table.id));
      await tx.insert(orderAuditLogs).values({
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated',
        from_status: '',
        to_status: nextToken.slice(0, 6),
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });
    });

    return { table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async payTableBill(code, payment_method = 'promptpay', { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const db = dbClient();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${cleanCode}`)
      .limit(1);
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
    }

    const unpaid = await db
      .select({ id: orders.id, total_amount: orders.total_amount })
      .from(orders)
      .where(
        and(
          eq(orders.table_code, table.table_code),
          eq(orders.session_closed, false),
          ne(orders.order_status, 'cancelled'),
          ne(orders.payment_status, 'paid')
        )
      );
    if (!unpaid.length) throw new StoreError('ไม่มีรายการค้างชำระสำหรับโต๊ะนี้', 400);

    const isCash = payment_method === 'cash';
    const nextPayStatus = isCash ? 'pending' : 'paid';
    const nextTableStatus = isCash ? 'billing' : 'occupied';
    const ts = nowIso();
    const nextToken = generateQrToken();

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          payment_method,
          payment_status: nextPayStatus,
          updated_at: ts,
        })
        .where(
          and(
            eq(orders.table_code, table.table_code),
            eq(orders.session_closed, false),
            ne(orders.order_status, 'cancelled'),
            ne(orders.payment_status, 'paid')
          )
        );

      await tx
        .update(tables)
        .set({
          status: nextTableStatus,
          qr_token: nextToken,
          qr_updated_at: ts,
        })
        .where(eq(tables.id, table.id));

      if (isCash) {
        await tx.insert(serviceCalls).values({
          table_code: table.table_code,
          request_type: 'check_bill',
          note: 'ลูกค้าเลือกชำระเงินสดที่เคาน์เตอร์/โต๊ะ',
          status: 'pending',
          created_at: ts,
        });
      }
    });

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
    const db = dbClient();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${cleanCode}`)
      .limit(1);
    if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);

    const ts = nowIso();
    const nextToken = generateQrToken();

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          session_closed: true,
          payment_status: sql`CASE WHEN ${orders.order_status} != 'cancelled' THEN 'paid' ELSE ${orders.payment_status} END`,
          order_status: sql`CASE WHEN ${orders.order_status} NOT IN ('served', 'cancelled') THEN 'served' ELSE ${orders.order_status} END`,
          updated_at: ts,
        })
        .where(and(eq(orders.table_code, table.table_code), eq(orders.session_closed, false)));

      await tx
        .update(serviceCalls)
        .set({ status: 'resolved' })
        .where(
          and(eq(serviceCalls.table_code, table.table_code), eq(serviceCalls.status, 'pending'))
        );

      await tx
        .update(tables)
        .set({ status: 'available', qr_token: nextToken, qr_updated_at: ts })
        .where(eq(tables.id, table.id));

      await tx.insert(orderAuditLogs).values({
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated_clear',
        from_status: '',
        to_status: nextToken.slice(0, 6),
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });
    });

    return { cleared: true, table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async getOrders({ table, status, paymentStatus, search, activeOnly } = {}) {
    const db = dbClient();
    const conditions = [];

    if (table) {
      const cleanTable = String(table).trim().toUpperCase();
      conditions.push(sql`UPPER(${orders.table_code}) = ${cleanTable}`);
    }
    if (status && status !== 'all') {
      conditions.push(eq(orders.order_status, status));
    }
    if (paymentStatus && paymentStatus !== 'all') {
      conditions.push(eq(orders.payment_status, paymentStatus));
    }
    if (search && search.trim()) {
      const kw = `%${search.trim()}%`;
      conditions.push(or(ilike(orders.order_code, kw), ilike(orders.table_code, kw)));
    }
    if (activeOnly === 'true' || activeOnly === true) {
      conditions.push(eq(orders.session_closed, false));
    }

    const baseQuery = db.select().from(orders);
    const rows = await (conditions.length ? baseQuery.where(and(...conditions)) : baseQuery)
      .orderBy(desc(orders.id))
      .limit(150);

    return attachOrderItems(db, rows);
  },

  async createOrder({ table_code, qr_token, items, customer_note = '' }) {
    if (!table_code) throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนสั่งอาหาร', 400);
    const db = dbClient();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${normalizedCode}`)
      .limit(1);
    if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    assertValidQrToken(table, qr_token);

    const settings = await this.getRestaurant();
    if (!settings.is_open) throw new StoreError('ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว', 400);

    const menuRows = (await db.select().from(menuItems)).map(normalizeMenuItem);
    const menuById = new Map(menuRows.map((m) => [m.id, m]));
    const { validatedItems, subtotal, serviceCharge, vatAmount, totalAmount } =
      validateAndBuildOrderItems(menuById, items, settings);

    const ts = nowIso();
    const tmpCode = `TMP-${crypto.randomUUID().slice(0, 8)}`;

    const createdOrder = await db.transaction(async (tx) => {
      const [roundRow] = await tx
        .select({
          max_round: sql`COALESCE(MAX(${orders.round_number}), 0)::int`,
        })
        .from(orders)
        .where(
          and(
            eq(orders.table_code, table.table_code),
            eq(orders.session_closed, false),
            ne(orders.order_status, 'cancelled')
          )
        );
      const roundNumber = Number(roundRow?.max_round || 0) + 1;

      const [inserted] = await tx
        .insert(orders)
        .values({
          order_code: tmpCode,
          table_id: Number(table.id),
          table_code: table.table_code,
          round_number: roundNumber,
          subtotal,
          service_charge: serviceCharge,
          vat_amount: vatAmount,
          total_amount: totalAmount,
          payment_method: 'unpaid',
          payment_status: 'pending',
          order_status: 'received',
          customer_note: String(customer_note || '').trim(),
          session_closed: false,
          created_at: ts,
          updated_at: ts,
        })
        .returning({ id: orders.id });

      const orderId = Number(inserted.id);
      const orderCode = formatOrderCode(orderId);

      const [updatedOrder] = await tx
        .update(orders)
        .set({ order_code: orderCode })
        .where(eq(orders.id, orderId))
        .returning();

      await tx.insert(orderItems).values(
        validatedItems.map((it) => ({
          order_id: orderId,
          menu_item_id: it.menu_item_id,
          item_name: it.item_name,
          unit_price: it.unit_price,
          quantity: it.quantity,
          selected_options_json: it.selected_options_json,
          item_note: it.item_note,
        }))
      );

      await tx.update(tables).set({ status: 'occupied' }).where(eq(tables.id, table.id));

      await tx.insert(orderAuditLogs).values({
        order_id: orderId,
        order_code: orderCode,
        table_code: table.table_code,
        action: 'order_created',
        from_status: '',
        to_status: 'received',
        staff_name: `โต๊ะ ${table.table_code}`,
        staff_role: 'customer',
        created_at: ts,
      });

      return updatedOrder;
    });

    return (await attachOrderItems(db, [createdOrder]))[0];
  },

  async updateOrderStatus(id, { order_status, payment_status }, staff) {
    const numId = Number(id);
    const db = dbClient();
    const [existing] = await db.select().from(orders).where(eq(orders.id, numId)).limit(1);
    if (!existing) throw new StoreError('ไม่พบออเดอร์', 404);

    const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
    if (order_status && !allowedStatuses.includes(order_status)) {
      throw new StoreError('สถานะออเดอร์ไม่ถูกต้อง', 400);
    }

    const nextStatus = order_status || existing.order_status;
    const nextPayment = payment_status || existing.payment_status;
    const ts = nowIso();

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(orders)
        .set({
          order_status: nextStatus,
          payment_status: nextPayment,
          updated_at: ts,
        })
        .where(eq(orders.id, numId))
        .returning();

      if (nextStatus !== existing.order_status) {
        await tx.insert(orderAuditLogs).values({
          order_id: existing.id,
          order_code: existing.order_code,
          table_code: existing.table_code,
          action: 'status_change',
          from_status: existing.order_status,
          to_status: nextStatus,
          staff_name: staff?.display_name || 'ระบบ',
          staff_role: staff?.role || '',
          created_at: ts,
        });
      }

      return row;
    });

    return (await attachOrderItems(db, [updated]))[0];
  },

  async getServiceCalls(status = 'pending') {
    const db = dbClient();
    if (status && status !== 'all') {
      return db
        .select()
        .from(serviceCalls)
        .where(eq(serviceCalls.status, status))
        .orderBy(desc(serviceCalls.id))
        .limit(50);
    }
    return db.select().from(serviceCalls).orderBy(desc(serviceCalls.id)).limit(50);
  },

  async createServiceCall({ table_code, qr_token, request_type = 'call_staff', note = '' }) {
    if (!table_code) throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนเรียกพนักงาน', 400);
    const db = dbClient();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${normalizedCode}`)
      .limit(1);
    if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    assertValidQrToken(table, qr_token);

    const ts = nowIso();
    const [created] = await db
      .insert(serviceCalls)
      .values({
        table_code: normalizedCode,
        request_type,
        note: String(note || '').trim(),
        status: 'pending',
        created_at: ts,
      })
      .returning();

    if (request_type === 'check_bill') {
      await db.update(tables).set({ status: 'billing' }).where(eq(tables.id, table.id));
    }
    return created;
  },

  async resolveServiceCall(id) {
    const numId = Number(id);
    const db = dbClient();
    const rows = await db
      .update(serviceCalls)
      .set({ status: 'resolved' })
      .where(eq(serviceCalls.id, numId))
      .returning();
    if (!rows.length) throw new StoreError('ไม่พบรายการเรียกพนักงาน', 404);
    return rows[0];
  },

  async authenticateStaff({ username, pin }) {
    const cleanPin = String(pin || '').trim();
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!cleanPin) throw new StoreError('กรุณากรอกรหัส PIN พนักงาน', 400);

    const db = dbClient();
    let matched = null;
    if (cleanUser) {
      const [candidate] = await db
        .select()
        .from(staffUsers)
        .where(and(sql`LOWER(${staffUsers.username}) = ${cleanUser}`, eq(staffUsers.is_active, true)))
        .limit(1);
      if (candidate && verifyPin(cleanPin, candidate.pin_hash)) {
        matched = candidate;
      }
    } else {
      const allActive = await db
        .select()
        .from(staffUsers)
        .where(eq(staffUsers.is_active, true));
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
    const db = dbClient();
    const rows = await db
      .select({
        id: staffUsers.id,
        username: staffUsers.username,
        display_name: staffUsers.display_name,
        role: staffUsers.role,
        is_active: staffUsers.is_active,
        created_at: staffUsers.created_at,
      })
      .from(staffUsers)
      .orderBy(asc(staffUsers.id));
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

    const db = dbClient();
    const existing = await db
      .select({ id: staffUsers.id })
      .from(staffUsers)
      .where(sql`LOWER(${staffUsers.username}) = ${cleanUser.toLowerCase()}`)
      .limit(1);
    if (existing.length) throw new StoreError(`ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว`, 409);

    const [created] = await db
      .insert(staffUsers)
      .values({
        username: cleanUser,
        display_name: cleanName,
        role,
        pin_hash: hashPin(cleanPin),
        is_active: true,
        created_at: nowIso(),
      })
      .returning({
        id: staffUsers.id,
        username: staffUsers.username,
        display_name: staffUsers.display_name,
        role: staffUsers.role,
        is_active: staffUsers.is_active,
        created_at: staffUsers.created_at,
      });

    return { ...created, id: Number(created.id), is_active: Boolean(created.is_active) };
  },

  async deleteStaffUser(id, actingStaffId) {
    const numId = Number(id);
    if (numId === Number(actingStaffId)) {
      throw new StoreError('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้', 400);
    }
    const db = dbClient();
    const [target] = await db.select().from(staffUsers).where(eq(staffUsers.id, numId)).limit(1);
    if (!target) throw new StoreError('ไม่พบบัญชีพนักงาน', 404);

    if (target.role === 'owner') {
      const [{ total }] = await db
        .select({ total: count() })
        .from(staffUsers)
        .where(and(eq(staffUsers.role, 'owner'), eq(staffUsers.is_active, true)));
      if (Number(total || 0) <= 1) {
        throw new StoreError('ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ', 400);
      }
    }

    await db.delete(staffUsers).where(eq(staffUsers.id, numId));
    return { deleted: true, id: numId };
  },

  async getAdminStats() {
    const db = dbClient();
    const [allOrders, allTables, allCalls, settings] = await Promise.all([
      db.select().from(orders),
      db.select().from(tables),
      db.select().from(serviceCalls),
      this.getRestaurant(),
    ]);
    return computeStatsFromLists({
      orders: allOrders,
      tables: allTables,
      serviceCalls: allCalls,
      settings,
    });
  },

  async getAdminAnalytics() {
    const db = dbClient();
    const [rawOrders, auditLogs] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.id)),
      db.select().from(orderAuditLogs).orderBy(desc(orderAuditLogs.id)).limit(30),
    ]);
    const enrichedOrders = await attachOrderItems(db, rawOrders);
    return computeAnalyticsFromLists({ orders: enrichedOrders, auditLogs });
  },

  async getAdminAuditLogs() {
    const db = dbClient();
    return db.select().from(orderAuditLogs).orderBy(desc(orderAuditLogs.id)).limit(40);
  },

  async getAdminDashboard({ staffRole, historyStatus = 'all', historySearch = '' }) {
    const canManageTables = staffRole === 'owner' || staffRole === 'staff';
    const isOwner = staffRole === 'owner';

    const [stats, activeOrders, pendingCalls, allTables, menu, restaurant] = await Promise.all([
      this.getAdminStats(),
      this.getOrders({ activeOnly: true }),
      this.getServiceCalls('pending'),
      this.getTables({ includeTokens: true }),
      this.getMenu(),
      this.getRestaurant(),
    ]);

    const [historyOrders, analytics, staffList] = await Promise.all([
      canManageTables ? this.getOrders({ status: historyStatus, search: historySearch }) : [],
      canManageTables ? this.getAdminAnalytics() : null,
      isOwner ? this.getStaffUsers() : [],
    ]);

    return {
      stats,
      activeOrders,
      serviceCalls: pendingCalls,
      tables: allTables,
      categories: menu.categories,
      menuItems: menu.items,
      restaurant,
      historyOrders,
      analytics,
      staffUsers: staffList,
      storageBackend: 'supabase-drizzle',
      serverTime: nowIso(),
    };
  },
};
