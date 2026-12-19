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
import { hashPassword, verifyPassword, validatePasswordStrength } from '../staffAuth.js';
import { PASSWORD_MAX_LENGTH } from '../passwordPolicy.js';
import { deleteMenuImage } from '../supabase/storage.js';
import {
  DEFAULT_RESTAURANT,
  buildTableSummary,
  computeStatsFromLists,
  computeAnalyticsFromLists,
  getBangkokDateKey,
  nowIso,
} from '../seedData.js';
import {
  StoreError,
  parsePositiveIntId,
  normalizeMenuItem,
  normalizeOrder,
  validateAndBuildOrderItems,
  formatOrderCode,
  generateQrToken,
  assertValidQrToken,
  stripTableSecrets,
} from '../storeHelpers.js';

const ALLOWED_PAYMENT_METHODS = ['promptpay', 'cash', 'card', 'credit_card'];
const ALLOWED_PAYMENT_STATUSES = ['pending', 'paid', 'refunded'];
const ALLOWED_SERVICE_CALL_TYPES = [
  'refill_water',
  'water',
  'utensils',
  'call_staff',
  'check_bill',
  'other',
];
const ATTACH_CHUNK_SIZE = 500;
const ANALYTICS_ORDER_LIMIT = 300;

const DUMMY_PASSWORD_HASH =
  '00112233445566778899aabbccddeeff:00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

function escapeLikePattern(str) {
  return String(str || '').replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function validateRate(value, label) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') {
    throw new StoreError(`${label}ต้องเป็นตัวเลขระหว่าง 0 ถึง 100`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new StoreError(`${label}ต้องอยู่ระหว่าง 0 ถึง 100`, 400);
  }
  return num;
}

function validatePrice(value, label = 'ราคา') {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') {
    throw new StoreError(`${label}ต้องเป็นตัวเลขที่ไม่ติดลบ`, 400);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 1000000) {
    throw new StoreError(`${label}ต้องเป็นตัวเลขที่ไม่ติดลบ`, 400);
  }
  return num;
}

function isPgErrorCode(err, code) {
  return err?.code === code || err?.cause?.code === code;
}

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
  const items = [];
  for (let i = 0; i < ids.length; i += ATTACH_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + ATTACH_CHUNK_SIZE);
    const chunkItems = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.order_id, chunk))
      .orderBy(asc(orderItems.id));
    items.push(...chunkItems);
  }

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
      name:
        patch.name !== undefined && patch.name !== null
          ? String(patch.name).trim() || cur.name
          : cur.name,
      tagline:
        patch.tagline !== undefined ? String(patch.tagline ?? '').trim() : cur.tagline,
      service_charge_rate:
        patch.service_charge_rate !== undefined
          ? validateRate(patch.service_charge_rate, 'อัตรา Service Charge')
          : cur.service_charge_rate,
      vat_rate:
        patch.vat_rate !== undefined ? validateRate(patch.vat_rate, 'อัตรา VAT') : cur.vat_rate,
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
    const conditions = [];
    if (category && category !== 'all') {
      conditions.push(
        or(
          eq(categories.slug, category),
          sql`CAST(${categories.id} AS TEXT) = ${category}`
        )
      );
    }
    if (search && String(search).trim()) {
      const kw = `%${escapeLikePattern(String(search).trim())}%`;
      conditions.push(or(ilike(menuItems.name, kw), ilike(menuItems.description, kw)));
    }
    if (includeUnavailable === 'false' || includeUnavailable === false) {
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

    const [catRows, itemRows] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.sort_order), asc(categories.id)),
      (conditions.length ? baseQuery.where(and(...conditions)) : baseQuery).orderBy(
        desc(menuItems.is_popular),
        asc(categories.sort_order),
        asc(menuItems.id)
      ),
    ]);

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

    const cleanName = String(name ?? '').trim();
    if (!cleanName || category_id === undefined || price === undefined) {
      throw new StoreError('กรุณากรอกชื่อเมนู หมวดหมู่ และราคาให้ถูกต้อง', 400);
    }
    const cleanCatId = parsePositiveIntId(category_id, 'หมวดหมู่เมนู');
    const cleanPrice = validatePrice(price, 'ราคาเมนู');
    if (options !== undefined && !Array.isArray(options)) {
      throw new StoreError('รูปแบบตัวเลือกเสริมของเมนูไม่ถูกต้อง', 400);
    }

    const db = dbClient();
    let inserted;
    try {
      [inserted] = await db
        .insert(menuItems)
        .values({
          category_id: cleanCatId,
          name: cleanName,
          description: String(description ?? '').trim(),
          price: cleanPrice,
          image_url: String(image_url ?? '').trim(),
          is_popular: Boolean(is_popular),
          is_spicy: Boolean(is_spicy),
          is_available: Boolean(is_available),
          options_json: JSON.stringify(Array.isArray(options) ? options : []),
        })
        .returning({ id: menuItems.id });
    } catch (err) {
      if (isPgErrorCode(err, '23503')) {
        throw new StoreError('ไม่พบหมวดหมู่เมนูที่ระบุ', 400);
      }
      throw err;
    }

    return getMenuItemWithCategory(db, inserted.id);
  },

  async updateMenuItem(id, payload) {
    const numId = parsePositiveIntId(id, 'รหัสเมนู');
    const db = dbClient();
    const [existing] = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.id, numId))
      .limit(1);
    if (!existing) throw new StoreError('ไม่พบเมนูที่ต้องการแก้ไข', 404);

    const nextCatId =
      payload.category_id !== undefined
        ? parsePositiveIntId(payload.category_id, 'หมวดหมู่เมนู')
        : existing.category_id;
    const nextPrice =
      payload.price !== undefined ? validatePrice(payload.price, 'ราคาเมนู') : existing.price;
    if (payload.options !== undefined && !Array.isArray(payload.options)) {
      throw new StoreError('รูปแบบตัวเลือกเสริมของเมนูไม่ถูกต้อง', 400);
    }

    const nextImageUrl =
      payload.image_url !== undefined
        ? String(payload.image_url ?? '').trim()
        : existing.image_url;

    try {
      await db
        .update(menuItems)
        .set({
          category_id: nextCatId,
          name:
            payload.name !== undefined && payload.name !== null
              ? String(payload.name).trim() || existing.name
              : existing.name,
          description:
            payload.description !== undefined
              ? String(payload.description ?? '').trim()
              : existing.description,
          price: nextPrice,
          image_url: nextImageUrl,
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
    } catch (err) {
      if (isPgErrorCode(err, '23503')) {
        throw new StoreError('ไม่พบหมวดหมู่เมนูที่ระบุ', 400);
      }
      throw err;
    }

    if (existing.image_url && existing.image_url !== nextImageUrl) {
      deleteMenuImage(existing.image_url).catch(() => {});
    }

    return getMenuItemWithCategory(db, numId);
  },

  async toggleMenuAvailability(id, isAvailable) {
    const numId = parsePositiveIntId(id, 'รหัสเมนู');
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
    const numId = parsePositiveIntId(id, 'รหัสเมนู');
    const db = dbClient();
    const deleted = await db
      .delete(menuItems)
      .where(eq(menuItems.id, numId))
      .returning({ id: menuItems.id, image_url: menuItems.image_url });
    if (!deleted.length) throw new StoreError('ไม่พบเมนู', 404);
    if (deleted[0].image_url) {
      deleteMenuImage(deleted[0].image_url).catch(() => {});
    }
    return { deleted: true, id: numId };
  },

  async getTables({ includeTokens = false, includeFinancials = false } = {}) {
    const db = dbClient();
    const showFinancials = includeFinancials || includeTokens;

    const [allTables, activeOrderRows] = await Promise.all([
      db.select().from(tables).orderBy(asc(tables.table_code)),
      showFinancials
        ? db
            .select({
              table_code: orders.table_code,
              total_amount: orders.total_amount,
              payment_status: orders.payment_status,
            })
            .from(orders)
            .where(
              and(
                eq(orders.session_closed, false),
                ne(orders.order_status, 'cancelled'),
                ne(orders.payment_status, 'refunded')
              )
            )
        : Promise.resolve([]),
    ]);

    // Backfill QR token atomically only if any table row actually lacks one
    const missing = allTables.filter((t) => !t.qr_token);
    if (missing.length > 0) {
      const ts = nowIso();
      await Promise.all(
        missing.map(async (row) => {
          const nextToken = generateQrToken();
          const updated = await db
            .update(tables)
            .set({ qr_token: nextToken, qr_updated_at: ts })
            .where(and(eq(tables.id, row.id), or(eq(tables.qr_token, ''), isNull(tables.qr_token))))
            .returning({ qr_token: tables.qr_token, qr_updated_at: tables.qr_updated_at });
          if (updated[0]) {
            row.qr_token = updated[0].qr_token;
            row.qr_updated_at = updated[0].qr_updated_at;
          }
        })
      );
    }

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
      const base = {
        id: Number(t.id),
        table_code: t.table_code,
        zone: t.zone,
        seats: Number(t.seats),
        status: t.status,
        qr_token: t.qr_token || '',
        qr_updated_at: t.qr_updated_at || '',
      };
      if (showFinancials) {
        const s = statsByTable.get(t.table_code) || {
          order_count: 0,
          active_total: 0,
          unpaid_total: 0,
        };
        base.order_count = s.order_count;
        base.active_total = Math.ceil(Number(s.active_total.toFixed(6)));
        base.unpaid_total = Math.ceil(Number(s.unpaid_total.toFixed(6)));
      }
      return includeTokens ? base : stripTableSecrets(base);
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
        const checkedIn = await db.transaction(async (tx) => {
          const updatedRows = await tx
            .update(tables)
            .set({ status: 'occupied' })
            .where(and(eq(tables.id, table.id), eq(tables.status, 'available')))
            .returning({ id: tables.id });
          if (updatedRows.length > 0) {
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
            return true;
          }
          return false;
        });
        if (checkedIn) table.status = 'occupied';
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
    const normalized = String(table_code ?? '').trim().toUpperCase();
    if (!normalized || !/^[A-Z0-9_-]{1,16}$/.test(normalized)) {
      throw new StoreError('รหัสโต๊ะต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 1–16 ตัว เช่น A05', 400);
    }
    const cleanSeats = Number(seats);
    if (!Number.isInteger(cleanSeats) || cleanSeats < 1 || cleanSeats > 99) {
      throw new StoreError('จำนวนที่นั่งต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 99', 400);
    }
    const db = dbClient();
    const existing = await db
      .select({ id: tables.id })
      .from(tables)
      .where(eq(tables.table_code, normalized))
      .limit(1);
    if (existing.length) throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);

    const ts = nowIso();
    const token = generateQrToken();
    let created;
    try {
      [created] = await db
        .insert(tables)
        .values({
          table_code: normalized,
          zone: String(zone ?? '').trim() || 'โซนหลัก',
          seats: cleanSeats,
          status: 'available',
          qr_token: token,
          qr_updated_at: ts,
        })
        .returning();
    } catch (err) {
      if (isPgErrorCode(err, '23505')) {
        throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);
      }
      throw err;
    }

    return { ...created, id: Number(created.id), seats: Number(created.seats) };
  },

  async deleteTable(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) throw new StoreError('กรุณาระบุเลขโต๊ะ', 400);
    const db = dbClient();
    const ts = nowIso();

    return db.transaction(async (tx) => {
      const [table] = await tx
        .select()
        .from(tables)
        .where(sql`UPPER(${tables.table_code}) = ${cleanCode}`)
        .for('update')
        .limit(1);
      if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
      if (table.status !== 'available') {
        throw new StoreError('สามารถลบได้เฉพาะโต๊ะที่สถานะว่าง (available) เท่านั้น', 400);
      }

      const [{ activeCount }] = await tx
        .select({ activeCount: count() })
        .from(orders)
        .where(
          and(
            eq(orders.table_id, table.id),
            eq(orders.session_closed, false),
            ne(orders.order_status, 'cancelled')
          )
        );
      if (Number(activeCount || 0) > 0) {
        throw new StoreError('ไม่สามารถลบโต๊ะที่ยังมีออเดอร์เปิดอยู่ได้', 400);
      }

      const [{ historyCount }] = await tx
        .select({ historyCount: count() })
        .from(orders)
        .where(eq(orders.table_id, table.id));
      if (Number(historyCount || 0) > 0) {
        throw new StoreError(
          `โต๊ะ ${table.table_code} มีประวัติออเดอร์เก่าอยู่ในระบบ ไม่สามารถลบถาวรได้`,
          409
        );
      }

      await tx.delete(tables).where(eq(tables.id, table.id));
      await tx
        .update(serviceCalls)
        .set({ status: 'resolved' })
        .where(
          and(eq(serviceCalls.table_code, table.table_code), eq(serviceCalls.status, 'pending'))
        );
      await tx.insert(orderAuditLogs).values({
        order_id: 0,
        order_code: `TBL-${table.table_code}`,
        table_code: table.table_code,
        action: 'table_deleted',
        from_status: table.status,
        to_status: 'deleted',
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });

      return { deleted: true, table_code: table.table_code };
    });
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
        to_status: 'rotated',
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });
    });

    return { table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
  },

  async payTableBill(
    code,
    payment_method = 'promptpay',
    { qrToken = '', bypassAuth = false, staff = null, expectedTotal = null } = {}
  ) {
    const cleanCode = String(code || '').trim().toUpperCase();
    let cleanMethod = String(payment_method || '').trim().toLowerCase();
    if (!ALLOWED_PAYMENT_METHODS.includes(cleanMethod)) {
      throw new StoreError('วิธีชำระเงินไม่ถูกต้อง', 400);
    }
    if (cleanMethod === 'card') cleanMethod = 'credit_card';

    const db = dbClient();
    const ts = nowIso();

    return db.transaction(async (tx) => {
      const [table] = await tx
        .select()
        .from(tables)
        .where(eq(tables.table_code, cleanCode))
        .for('update')
        .limit(1);
      if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
      if (!bypassAuth) {
        assertValidQrToken(table, qrToken);
      }

      // Only authenticated owner/staff can finalize payment_status = 'paid'.
      // Customer-initiated requests transition the table to 'billing' and alert staff to verify payment.
      // When staff confirms payment, close the table session, mark table available, and auto-rotate QR for next guest.
      const isStaffConfirmed = Boolean(bypassAuth);
      const nextPayStatus = isStaffConfirmed ? 'paid' : 'pending';
      const nextTableStatus = isStaffConfirmed ? 'available' : 'billing';
      const nextToken = isStaffConfirmed ? generateQrToken() : table.qr_token;

      const pendingOrders = await tx
        .select({ id: orders.id, total_amount: orders.total_amount })
        .from(orders)
        .where(
          and(
            eq(orders.table_code, table.table_code),
            eq(orders.session_closed, false),
            ne(orders.order_status, 'cancelled'),
            eq(orders.payment_status, 'pending')
          )
        );

      if (!pendingOrders.length) {
        throw new StoreError('ไม่มีรายการค้างชำระสำหรับโต๊ะนี้', 400);
      }

      const totalPending = Math.ceil(
        Number(pendingOrders.reduce((sum, r) => sum + Number(r.total_amount || 0), 0).toFixed(6))
      );

      if (
        isStaffConfirmed &&
        expectedTotal !== null &&
        expectedTotal !== undefined &&
        Number.isFinite(Number(expectedTotal)) &&
        Math.ceil(Number(expectedTotal)) !== totalPending
      ) {
        throw new StoreError(
          `ยอดค้างชำระของโต๊ะ ${table.table_code} เปลี่ยนเป็น ฿${totalPending.toLocaleString()} (มีออเดอร์ใหม่เข้ามา) กรุณารีเฟรชตรวจสอบก่อนยืนยันครับ`,
          409
        );
      }

      const orderIds = pendingOrders.map((o) => Number(o.id));
      await tx
        .update(orders)
        .set({
          payment_method: cleanMethod,
          payment_status: nextPayStatus,
          updated_at: ts,
        })
        .where(inArray(orders.id, orderIds));

      if (isStaffConfirmed) {
        await tx
          .update(orders)
          .set({
            session_closed: true,
            order_status: sql`CASE WHEN ${orders.order_status} NOT IN ('served', 'cancelled') THEN 'served' ELSE ${orders.order_status} END`,
            updated_at: ts,
          })
          .where(and(eq(orders.table_code, table.table_code), eq(orders.session_closed, false)));

        await tx
          .update(tables)
          .set({ status: nextTableStatus, qr_token: nextToken, qr_updated_at: ts })
          .where(eq(tables.id, table.id));
      } else {
        await tx.update(tables).set({ status: nextTableStatus }).where(eq(tables.id, table.id));
      }

      if (!isStaffConfirmed) {
        const existingPendingCall = await tx
          .select({ id: serviceCalls.id })
          .from(serviceCalls)
          .where(
            and(
              eq(serviceCalls.table_code, table.table_code),
              eq(serviceCalls.request_type, 'check_bill'),
              eq(serviceCalls.status, 'pending')
            )
          )
          .limit(1);

        const methodLabel =
          cleanMethod === 'cash'
            ? 'เงินสด'
            : cleanMethod === 'credit_card'
              ? 'บัตรเครดิต/เดบิต (นำเครื่อง EDC มาที่โต๊ะ)'
              : 'PromptPay (รอพนักงานตรวจสอบยอดโอน)';
        const callNote = `ลูกค้าแจ้งชำระเงินด้วย ${methodLabel}`;

        if (!existingPendingCall.length) {
          await tx.insert(serviceCalls).values({
            table_code: table.table_code,
            request_type: 'check_bill',
            note: callNote,
            status: 'pending',
            created_at: ts,
          });
        } else {
          await tx
            .update(serviceCalls)
            .set({ note: callNote })
            .where(eq(serviceCalls.id, existingPendingCall[0].id));
        }
      } else {
        await tx
          .update(serviceCalls)
          .set({ status: 'resolved' })
          .where(
            and(eq(serviceCalls.table_code, table.table_code), eq(serviceCalls.status, 'pending'))
          );

        await tx.insert(orderAuditLogs).values({
          order_id: 0,
          order_code: `PAY-${table.table_code}`,
          table_code: table.table_code,
          action: 'table_bill_paid',
          from_status: 'pending',
          to_status: `paid:${cleanMethod}`,
          staff_name: staff?.display_name || 'พนักงาน',
          staff_role: staff?.role || 'staff',
          created_at: ts,
        });

        await tx.insert(orderAuditLogs).values({
          order_id: 0,
          order_code: `QR-${table.table_code}`,
          table_code: table.table_code,
          action: 'qr_rotated',
          from_status: '',
          to_status: 'rotated',
          staff_name: staff?.display_name || 'พนักงาน',
          staff_role: staff?.role || 'staff',
          created_at: ts,
        });
      }

      return {
        table_code: table.table_code,
        payment_method: cleanMethod,
        payment_status: nextPayStatus,
        paid_orders_count: pendingOrders.length,
        total_amount: totalPending,
        reference_code: `SAILOM-${Date.now().toString().slice(-6)}`,
        qr_rotated: isStaffConfirmed,
        qr_token: isStaffConfirmed ? nextToken : undefined,
      };
    });
  },

  async clearTable(code, staff, { payment_method = 'cash' } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    let fallbackMethod = ALLOWED_PAYMENT_METHODS.includes(payment_method)
      ? payment_method
      : 'cash';
    if (fallbackMethod === 'card') fallbackMethod = 'credit_card';
    const db = dbClient();
    const ts = nowIso();
    const nextToken = generateQrToken();

    return db.transaction(async (tx) => {
      const [table] = await tx
        .select()
        .from(tables)
        .where(eq(tables.table_code, cleanCode))
        .for('update')
        .limit(1);
      if (!table) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);

      const unsettledBefore = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.table_code, table.table_code),
            eq(orders.session_closed, false),
            ne(orders.order_status, 'cancelled'),
            eq(orders.payment_status, 'pending')
          )
        );

      await tx
        .update(orders)
        .set({
          session_closed: true,
          payment_method: sql`CASE WHEN ${orders.order_status} != 'cancelled' AND ${orders.payment_status} = 'pending' AND ${orders.payment_method} = 'unpaid' THEN ${fallbackMethod} ELSE ${orders.payment_method} END`,
          payment_status: sql`CASE WHEN ${orders.order_status} != 'cancelled' AND ${orders.payment_status} = 'pending' THEN 'paid' ELSE ${orders.payment_status} END`,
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

      if (unsettledBefore.length > 0) {
        await tx.insert(orderAuditLogs).values({
          order_id: 0,
          order_code: `PAY-${table.table_code}`,
          table_code: table.table_code,
          action: 'table_bill_paid',
          from_status: 'pending',
          to_status: `paid:${fallbackMethod}`,
          staff_name: staff?.display_name || 'ระบบ',
          staff_role: staff?.role || 'staff',
          created_at: ts,
        });
      }

      await tx.insert(orderAuditLogs).values({
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated_clear',
        from_status: '',
        to_status: 'rotated',
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });

      return { cleared: true, table_code: table.table_code, qr_token: nextToken, qr_updated_at: ts };
    });
  },

  async getOrders({ table, status, paymentStatus, search, activeOnly } = {}) {
    const db = dbClient();
    const conditions = [];
    const isActiveOnly = activeOnly === 'true' || activeOnly === true;

    if (table) {
      const cleanTable = String(table).trim().toUpperCase();
      conditions.push(eq(orders.table_code, cleanTable));
    }
    if (status && status !== 'all') {
      conditions.push(eq(orders.order_status, status));
    }
    if (paymentStatus && paymentStatus !== 'all') {
      conditions.push(eq(orders.payment_status, paymentStatus));
    }
    if (search && String(search).trim()) {
      const kw = `%${escapeLikePattern(String(search).trim())}%`;
      conditions.push(or(ilike(orders.order_code, kw), ilike(orders.table_code, kw)));
    }
    if (isActiveOnly) {
      conditions.push(eq(orders.session_closed, false));
    }

    const baseQuery = db.select().from(orders);
    const ordered = (conditions.length ? baseQuery.where(and(...conditions)) : baseQuery).orderBy(
      desc(orders.id)
    );
    const rows = isActiveOnly ? await ordered : await ordered.limit(150);

    return attachOrderItems(db, rows);
  },

  async createOrder({ table_code, qr_token, items, customer_note = '' }) {
    if (!table_code) throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนสั่งอาหาร', 400);
    const db = dbClient();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const ts = nowIso();
    const tmpCode = `TMP-${crypto.randomUUID().slice(0, 8)}`;

    const createdOrder = await db.transaction(async (tx) => {
      const [table] = await tx
        .select()
        .from(tables)
        .where(sql`UPPER(${tables.table_code}) = ${normalizedCode}`)
        .for('update')
        .limit(1);
      if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
      assertValidQrToken(table, qr_token);

      const settingsRows = await tx
        .select()
        .from(restaurantSettings)
        .where(eq(restaurantSettings.id, 1))
        .limit(1);
      const settings = settingsRows[0] || DEFAULT_RESTAURANT;
      if (!settings.is_open) throw new StoreError('ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว', 400);

      const requestedIds = [
        ...new Set(
          (Array.isArray(items) ? items : [])
            .map((it) => Number(it?.menu_item_id))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];
      const menuRows = requestedIds.length
        ? (await tx.select().from(menuItems).where(inArray(menuItems.id, requestedIds))).map(
            normalizeMenuItem
          )
        : [];
      const menuById = new Map(menuRows.map((m) => [m.id, m]));
      const { validatedItems, subtotal, serviceCharge, vatAmount, totalAmount } =
        validateAndBuildOrderItems(menuById, items, settings);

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
          customer_note: String(customer_note || '').trim().slice(0, 500),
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
          item_note: it.item_note.slice(0, 300),
        }))
      );

      if (table.status !== 'billing') {
        await tx.update(tables).set({ status: 'occupied' }).where(eq(tables.id, table.id));
      }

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
    const numId = parsePositiveIntId(id, 'รหัสออเดอร์');
    const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
    if (order_status && !allowedStatuses.includes(order_status)) {
      throw new StoreError('สถานะออเดอร์ไม่ถูกต้อง', 400);
    }

    if (payment_status !== undefined) {
      if (!staff || !['owner', 'staff'].includes(staff.role)) {
        throw new StoreError('ตำแหน่งของคุณไม่มีสิทธิ์แก้ไขสถานะการชำระเงิน', 403);
      }
      if (!ALLOWED_PAYMENT_STATUSES.includes(payment_status)) {
        throw new StoreError('สถานะการชำระเงินไม่ถูกต้อง', 400);
      }
    }

    const db = dbClient();
    const ts = nowIso();

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, numId))
        .for('update')
        .limit(1);
      if (!existing) throw new StoreError('ไม่พบออเดอร์', 404);
      if (existing.session_closed && order_status) {
        throw new StoreError('ไม่สามารถเปลี่ยนสถานะออเดอร์ที่ปิดรอบบิลแล้วได้', 400);
      }
      if (existing.order_status === 'cancelled' && order_status && order_status !== 'cancelled') {
        throw new StoreError('ไม่สามารถเปลี่ยนสถานะออเดอร์ที่ยกเลิกแล้วได้', 400);
      }
      if (
        order_status === 'cancelled' &&
        existing.payment_status === 'paid' &&
        (!staff || !['owner', 'staff'].includes(staff.role))
      ) {
        throw new StoreError('ไม่สามารถยกเลิกออเดอร์ที่ชำระเงินแล้วได้ กรุณาแจ้งผู้จัดการร้าน', 403);
      }

      const nextStatus = order_status || existing.order_status;
      const nextPayment = payment_status || existing.payment_status;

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

      if (nextPayment !== existing.payment_status) {
        await tx.insert(orderAuditLogs).values({
          order_id: existing.id,
          order_code: existing.order_code,
          table_code: existing.table_code,
          action: 'payment_status_change',
          from_status: existing.payment_status,
          to_status: nextPayment,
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
    const cleanType = String(request_type || 'call_staff').trim();
    if (!ALLOWED_SERVICE_CALL_TYPES.includes(cleanType)) {
      throw new StoreError('ประเภทคำขอเรียกพนักงานไม่ถูกต้อง', 400);
    }
    const cleanNote = String(note || '').trim().slice(0, 300);

    const db = dbClient();
    const normalizedCode = String(table_code).trim().toUpperCase();
    const [table] = await db
      .select()
      .from(tables)
      .where(sql`UPPER(${tables.table_code}) = ${normalizedCode}`)
      .limit(1);
    if (!table) throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
    assertValidQrToken(table, qr_token);

    // Deduplicate rapid repeated calls of the same type within 60 seconds
    const recentPending = await db
      .select()
      .from(serviceCalls)
      .where(
        and(
          eq(serviceCalls.table_code, table.table_code),
          eq(serviceCalls.request_type, cleanType),
          eq(serviceCalls.status, 'pending')
        )
      )
      .orderBy(desc(serviceCalls.id))
      .limit(1);

    if (recentPending.length > 0) {
      const lastTs = Date.parse(recentPending[0].created_at);
      if (!Number.isNaN(lastTs) && Date.now() - lastTs < 60 * 1000) {
        return recentPending[0];
      }
    }

    const ts = nowIso();
    const [created] = await db
      .insert(serviceCalls)
      .values({
        table_code: table.table_code,
        request_type: cleanType,
        note: cleanNote,
        status: 'pending',
        created_at: ts,
      })
      .returning();

    if (cleanType === 'check_bill') {
      await db.update(tables).set({ status: 'billing' }).where(eq(tables.id, table.id));
    }
    return created;
  },

  async resolveServiceCall(id, staff = null) {
    const numId = parsePositiveIntId(id, 'รหัสรายการเรียกพนักงาน');
    const db = dbClient();
    const [existing] = await db
      .select()
      .from(serviceCalls)
      .where(eq(serviceCalls.id, numId))
      .limit(1);
    if (!existing) throw new StoreError('ไม่พบรายการเรียกพนักงาน', 404);
    if (
      existing.request_type === 'check_bill' &&
      staff &&
      !['owner', 'staff'].includes(staff.role)
    ) {
      throw new StoreError('ตำแหน่งครัวไม่สามารถปิดคำขอเช็กบิลได้', 403);
    }
    const [updated] = await db
      .update(serviceCalls)
      .set({ status: 'resolved' })
      .where(eq(serviceCalls.id, numId))
      .returning();
    return updated;
  },

  async getActiveStaffById(id) {
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const db = dbClient();
    const [row] = await db
      .select({
        id: staffUsers.id,
        username: staffUsers.username,
        display_name: staffUsers.display_name,
        role: staffUsers.role,
        password_hash: staffUsers.password_hash,
        is_active: staffUsers.is_active,
      })
      .from(staffUsers)
      .where(and(eq(staffUsers.id, numId), eq(staffUsers.is_active, true)))
      .limit(1);
    if (!row) return null;
    return {
      id: Number(row.id),
      username: row.username,
      display_name: row.display_name,
      role: row.role,
      password_hash: row.password_hash,
    };
  },

  async authenticateStaff({ username, password }) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const rawPassword = typeof password === 'string' ? password : '';
    if (!cleanUser) throw new StoreError('กรุณากรอกชื่อผู้ใช้พนักงาน', 400);
    if (!rawPassword) throw new StoreError('กรุณากรอกรหัสผ่านพนักงาน', 400);
    if (rawPassword.length > PASSWORD_MAX_LENGTH) {
      return null;
    }

    const db = dbClient();
    const [candidate] = await db
      .select()
      .from(staffUsers)
      .where(and(sql`LOWER(${staffUsers.username}) = ${cleanUser}`, eq(staffUsers.is_active, true)))
      .limit(1);

    const hashToCheck = candidate?.password_hash || DUMMY_PASSWORD_HASH;
    const matched = verifyPassword(rawPassword, hashToCheck);
    if (!candidate || !matched) {
      return null;
    }

    return {
      id: Number(candidate.id),
      username: candidate.username,
      display_name: candidate.display_name,
      role: candidate.role,
      password_hash: candidate.password_hash,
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

  async createStaffUser({ username, display_name, role = 'staff', password }) {
    const cleanUser = String(username || '').trim();
    const cleanName = String(display_name || '').trim();
    const rawPassword = typeof password === 'string' ? password : '';

    if (!cleanUser || !/^[a-zA-Z0-9_.-]{2,30}$/.test(cleanUser)) {
      throw new StoreError('ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 2–30 ตัว', 400);
    }
    if (!cleanName) throw new StoreError('กรุณากรอกชื่อแสดงผลของพนักงาน', 400);
    const pwCheck = validatePasswordStrength(rawPassword);
    if (!pwCheck.valid) throw new StoreError(pwCheck.error, 400);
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

    let created;
    try {
      [created] = await db
        .insert(staffUsers)
        .values({
          username: cleanUser,
          display_name: cleanName,
          role,
          password_hash: hashPassword(rawPassword),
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
    } catch (err) {
      if (isPgErrorCode(err, '23505')) {
        throw new StoreError(`ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว`, 409);
      }
      throw err;
    }

    return { ...created, id: Number(created.id), is_active: Boolean(created.is_active) };
  },

  async updateStaffPassword(id, { password }) {
    const numId = parsePositiveIntId(id, 'รหัสพนักงาน');
    const rawPassword = typeof password === 'string' ? password : '';
    const pwCheck = validatePasswordStrength(rawPassword);
    if (!pwCheck.valid) throw new StoreError(pwCheck.error, 400);

    const db = dbClient();
    const [updated] = await db
      .update(staffUsers)
      .set({ password_hash: hashPassword(rawPassword) })
      .where(eq(staffUsers.id, numId))
      .returning({
        id: staffUsers.id,
        username: staffUsers.username,
        display_name: staffUsers.display_name,
        role: staffUsers.role,
        is_active: staffUsers.is_active,
      });

    if (!updated) throw new StoreError('ไม่พบบัญชีพนักงาน', 404);
    return { ...updated, id: Number(updated.id), is_active: Boolean(updated.is_active) };
  },

  async deleteStaffUser(id, actingStaffId) {
    const numId = parsePositiveIntId(id, 'รหัสพนักงาน');
    if (numId === Number(actingStaffId)) {
      throw new StoreError('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้', 400);
    }
    const db = dbClient();

    return db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(staffUsers)
        .where(eq(staffUsers.id, numId))
        .for('update')
        .limit(1);
      if (!target) throw new StoreError('ไม่พบบัญชีพนักงาน', 404);

      if (target.role === 'owner') {
        const activeOwners = await tx
          .select({ id: staffUsers.id })
          .from(staffUsers)
          .where(and(eq(staffUsers.role, 'owner'), eq(staffUsers.is_active, true)))
          .for('update');
        if (activeOwners.length <= 1) {
          throw new StoreError('ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ', 400);
        }
      }

      await tx.delete(staffUsers).where(eq(staffUsers.id, numId));
      return { deleted: true, id: numId };
    });
  },

  async getAdminStats({
    includeRevenue = true,
    includeCheckBillCalls = includeRevenue,
    restaurant = null,
  } = {}) {
    const db = dbClient();
    // Compute Bangkok day boundaries in UTC ISO format for index-friendly SQL aggregation
    const bangkokDateKey = getBangkokDateKey(new Date());
    const startUtcIso = new Date(`${bangkokDateKey}T00:00:00+07:00`).toISOString();
    const endUtcIso = new Date(`${bangkokDateKey}T23:59:59.999+07:00`).toISOString();

    const [[orderAgg], [tableAgg], [callAgg], settings] = await Promise.all([
      db
        .select({
          today_orders: sql`COUNT(*) FILTER (WHERE ${orders.order_status} != 'cancelled' AND ${orders.payment_status} != 'refunded' AND ${orders.created_at} >= ${startUtcIso} AND ${orders.created_at} <= ${endUtcIso})::int`,
          today_revenue: sql`COALESCE(SUM(${orders.total_amount}) FILTER (WHERE ${orders.order_status} != 'cancelled' AND ${orders.payment_status} != 'refunded' AND ${orders.created_at} >= ${startUtcIso} AND ${orders.created_at} <= ${endUtcIso}), 0)::double precision`,
          active_kitchen_orders: sql`COUNT(*) FILTER (WHERE ${orders.session_closed} = false AND ${orders.order_status} IN ('received', 'preparing', 'ready'))::int`,
        })
        .from(orders),
      db
        .select({
          total_tables: sql`COUNT(*)::int`,
          occupied_tables: sql`COUNT(*) FILTER (WHERE ${tables.status} IN ('occupied', 'billing'))::int`,
        })
        .from(tables),
      db
        .select({
          pending_service_calls: includeCheckBillCalls
            ? sql`COUNT(*) FILTER (WHERE ${serviceCalls.status} = 'pending')::int`
            : sql`COUNT(*) FILTER (WHERE ${serviceCalls.status} = 'pending' AND ${serviceCalls.request_type} != 'check_bill')::int`,
        })
        .from(serviceCalls),
      restaurant ? Promise.resolve(restaurant) : this.getRestaurant(),
    ]);

    const todayOrders = Number(orderAgg?.today_orders || 0);
    const todayRevenue = Math.ceil(Number(orderAgg?.today_revenue || 0));
    const avgOrder = todayOrders > 0 ? Math.ceil(todayRevenue / todayOrders) : 0;

    return {
      today_revenue: includeRevenue ? todayRevenue : null,
      today_orders: todayOrders,
      avg_order_value: includeRevenue ? avgOrder : null,
      active_kitchen_orders: Number(orderAgg?.active_kitchen_orders || 0),
      occupied_tables: Number(tableAgg?.occupied_tables || 0),
      total_tables: Number(tableAgg?.total_tables || 0),
      pending_service_calls: Number(callAgg?.pending_service_calls || 0),
      is_open: Boolean(settings?.is_open ?? true),
    };
  },

  async getAdminAnalytics() {
    const db = dbClient();
    const [rawOrders, auditLogs] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.id)).limit(ANALYTICS_ORDER_LIMIT),
      db.select().from(orderAuditLogs).orderBy(desc(orderAuditLogs.id)).limit(30),
    ]);
    const enrichedOrders = await attachOrderItems(db, rawOrders);
    return computeAnalyticsFromLists({ orders: enrichedOrders, auditLogs });
  },

  async getAdminAuditLogs() {
    const db = dbClient();
    return db.select().from(orderAuditLogs).orderBy(desc(orderAuditLogs.id)).limit(40);
  },

  async getAdminDashboard({
    staffRole,
    tab = 'all',
    historyStatus = 'all',
    historySearch = '',
  }) {
    const canManageTables = staffRole === 'owner' || staffRole === 'staff';
    const isOwner = staffRole === 'owner';
    const fetchAll = !tab || tab === 'all';

    // Core lightweight queries always needed for header/KPI/kitchen alerts
    const [restaurant, activeOrders, pendingCalls] = await Promise.all([
      this.getRestaurant(),
      this.getOrders({ activeOnly: true }),
      this.getServiceCalls('pending'),
    ]);

    const [stats, allTables, menu, historyOrders, analytics, staffList] = await Promise.all([
      this.getAdminStats({ includeRevenue: canManageTables, restaurant }),
      fetchAll || tab === 'tables'
        ? this.getTables({ includeTokens: canManageTables, includeFinancials: canManageTables })
        : Promise.resolve(undefined),
      fetchAll || tab === 'menu' ? this.getMenu() : Promise.resolve(undefined),
      canManageTables && (fetchAll || tab === 'history')
        ? this.getOrders({ status: historyStatus, search: historySearch })
        : Promise.resolve(undefined),
      canManageTables && (fetchAll || tab === 'analytics')
        ? this.getAdminAnalytics()
        : Promise.resolve(undefined),
      isOwner && (fetchAll || tab === 'staff') ? this.getStaffUsers() : Promise.resolve(undefined),
    ]);

    const visibleCalls = canManageTables
      ? pendingCalls
      : pendingCalls.filter((c) => c.request_type !== 'check_bill');

    return {
      stats,
      activeOrders,
      serviceCalls: visibleCalls,
      ...(allTables !== undefined ? { tables: allTables } : {}),
      ...(menu !== undefined ? { categories: menu.categories, menuItems: menu.items } : {}),
      restaurant,
      ...(historyOrders !== undefined ? { historyOrders } : {}),
      ...(analytics !== undefined ? { analytics } : {}),
      ...(staffList !== undefined ? { staffUsers: staffList } : {}),
      storageBackend: 'supabase-drizzle',
      serverTime: nowIso(),
    };
  },
};
