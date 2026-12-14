import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob';
import { hashPin, verifyPin } from '../staffAuth';
import {
  createInitialBlobState,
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

const STATE_PATH = 'sailom-bangpu/db-state-v1.json';
const MAX_CAS_RETRIES = 8;
const MAX_AUDIT_LOGS = 300;
const MAX_CLOSED_ORDERS = 500;

function getCache() {
  if (!globalThis.__sailomBlobCache) {
    globalThis.__sailomBlobCache = { httpEtag: null, state: null };
  }
  return globalThis.__sailomBlobCache;
}

function setCache(httpEtag, state) {
  globalThis.__sailomBlobCache = { httpEtag, state };
}

function isNotFoundError(err) {
  if (!err) return false;
  if (err instanceof BlobNotFoundError) return true;
  const msg = String(err.message || '').toLowerCase();
  return err.name === 'BlobNotFoundError' || err.status === 404 || msg.includes('not found');
}

function isPreconditionError(err) {
  if (!err) return false;
  if (err instanceof BlobPreconditionFailedError) return true;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.name === 'BlobPreconditionFailedError' ||
    err.status === 412 ||
    msg.includes('precondition') ||
    msg.includes('etag mismatch') ||
    msg.includes('412') ||
    msg.includes('already exists')
  );
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readState({ bypassCache = false } = {}) {
  const cache = getCache();

  let res = null;
  try {
    res = await get(STATE_PATH, {
      access: 'private',
      useCache: false,
      ...(!bypassCache && cache.httpEtag && cache.state ? { ifNoneMatch: cache.httpEtag } : {}),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      res = null;
    } else {
      throw err;
    }
  }

  if (!res) {
    const initial = createInitialBlobState();
    try {
      await put(STATE_PATH, JSON.stringify(initial), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: 'application/json',
      });
      setCache(null, initial);
      return { state: initial };
    } catch (err) {
      // Another cold-starting serverless instance created it simultaneously; re-read it
      if (isPreconditionError(err) || String(err?.message || '').toLowerCase().includes('overwrite')) {
        return readState({ bypassCache: true });
      }
      throw err;
    }
  }

  if (res.statusCode === 304 && cache.state) {
    return { state: cache.state };
  }

  if (res.statusCode !== 200 || !res.stream) {
    return readState({ bypassCache: true });
  }

  const text = await new Response(res.stream).text();
  const parsed = JSON.parse(text);
  setCache(res.blob?.etag || null, parsed);
  return { state: parsed };
}

async function mutateState(mutator) {
  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt += 1) {
    // 1. Read authoritative Blob API ETag from head() BEFORE reading body so ifMatch matches S3 object ETag
    let meta = null;
    try {
      meta = await head(STATE_PATH);
    } catch (err) {
      if (isNotFoundError(err)) {
        await readState({ bypassCache: true });
        meta = await head(STATE_PATH);
      } else {
        throw err;
      }
    }

    // 2. Read full fresh state directly from origin
    const { state } = await readState({ bypassCache: true });
    const draft = structuredClone(state);
    const outcome = mutator(draft);

    if (outcome && outcome.abort) {
      return outcome.value;
    }

    // Keep state compact: preserve ALL active orders, trim only very old closed orders & audit logs
    if (draft.order_audit_logs.length > MAX_AUDIT_LOGS) {
      draft.order_audit_logs = draft.order_audit_logs.slice(-MAX_AUDIT_LOGS);
    }
    const closedOrders = draft.orders.filter((o) => o.session_closed);
    if (closedOrders.length > MAX_CLOSED_ORDERS) {
      const activeOrders = draft.orders.filter((o) => !o.session_closed);
      const keepClosed = closedOrders.slice(-MAX_CLOSED_ORDERS);
      draft.orders = [...keepClosed, ...activeOrders].sort((a, b) => a.id - b.id);
    }

    try {
      await put(STATE_PATH, JSON.stringify(draft), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        ifMatch: meta.etag,
      });
      // Reset HTTP ETag so the next get() pulls the new HTTP ETag cleanly
      setCache(null, draft);
      return outcome?.value;
    } catch (err) {
      if (isPreconditionError(err) && attempt < MAX_CAS_RETRIES - 1) {
        setCache(null, null);
        await sleep(35 + Math.floor(Math.random() * 65));
        continue;
      }
      throw err;
    }
  }
  throw new StoreError('ระบบกำลังบันทึกข้อมูลพร้อมกันหลายรายการ กรุณาลองอีกครั้ง', 503);
}

function enrichMenu(state, { category, search, includeUnavailable } = {}) {
  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const categories = [...state.categories].sort(
    (a, b) => a.sort_order - b.sort_order || a.id - b.id
  );
  const kw = String(search || '').trim().toLowerCase();

  const items = state.menu_items
    .map((m) => {
      const cat = catMap.get(m.category_id);
      return normalizeMenuItem({
        ...m,
        category_name: cat?.name || '',
        category_slug: cat?.slug || '',
      });
    })
    .filter((m) => {
      if (category && category !== 'all') {
        if (m.category_slug !== category && String(m.category_id) !== String(category)) {
          return false;
        }
      }
      if (kw) {
        if (
          !m.name.toLowerCase().includes(kw) &&
          !(m.description || '').toLowerCase().includes(kw)
        ) {
          return false;
        }
      }
      if (includeUnavailable === 'false' && !m.is_available) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (Number(b.is_popular) !== Number(a.is_popular)) {
        return Number(b.is_popular) - Number(a.is_popular);
      }
      const catA = catMap.get(a.category_id)?.sort_order ?? 99;
      const catB = catMap.get(b.category_id)?.sort_order ?? 99;
      return catA - catB || a.id - b.id;
    });

  return { categories, items };
}

function enrichTables(state) {
  return [...state.tables]
    .sort((a, b) => a.table_code.localeCompare(b.table_code))
    .map((t) => {
      const active = state.orders.filter(
        (o) =>
          o.table_code === t.table_code &&
          !o.session_closed &&
          o.order_status !== 'cancelled'
      );
      const activeTotal = active.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      const unpaidTotal = active
        .filter((o) => o.payment_status === 'pending')
        .reduce((s, o) => s + Number(o.total_amount || 0), 0);
      return {
        ...t,
        order_count: active.length,
        active_total: Number(activeTotal.toFixed(2)),
        unpaid_total: Number(unpaidTotal.toFixed(2)),
      };
    });
}

function filterOrders(state, { table, status, paymentStatus, search, activeOnly } = {}) {
  const tableUpper = table ? String(table).trim().toUpperCase() : '';
  const kw = search ? String(search).trim().toUpperCase() : '';

  return state.orders
    .filter((o) => {
      if (tableUpper && o.table_code.toUpperCase() !== tableUpper) return false;
      if (status && status !== 'all' && o.order_status !== status) return false;
      if (paymentStatus && paymentStatus !== 'all' && o.payment_status !== paymentStatus) {
        return false;
      }
      if (kw) {
        const hit =
          o.order_code.toUpperCase().includes(kw) || o.table_code.toUpperCase().includes(kw);
        if (!hit) return false;
      }
      if (activeOnly === 'true' || activeOnly === true) {
        if (o.session_closed) return false;
      }
      return true;
    })
    .sort((a, b) => b.id - a.id)
    .slice(0, 150)
    .map((o) => normalizeOrder(o));
}

export const blobDriver = {
  backend: 'vercel-blob',

  async getRestaurant() {
    const { state } = await readState();
    return {
      ...state.restaurant_settings,
      is_open: Boolean(state.restaurant_settings.is_open),
    };
  },

  async updateRestaurant(patch) {
    return mutateState((draft) => {
      const cur = draft.restaurant_settings;
      draft.restaurant_settings = {
        ...cur,
        name: patch.name !== undefined ? String(patch.name) : cur.name,
        tagline: patch.tagline !== undefined ? String(patch.tagline) : cur.tagline,
        service_charge_rate:
          patch.service_charge_rate !== undefined
            ? Number(patch.service_charge_rate)
            : cur.service_charge_rate,
        vat_rate: patch.vat_rate !== undefined ? Number(patch.vat_rate) : cur.vat_rate,
        is_open: patch.is_open !== undefined ? Boolean(patch.is_open) : Boolean(cur.is_open),
      };
      return { value: { ...draft.restaurant_settings } };
    });
  },

  async getMenu(filters) {
    const { state } = await readState();
    return enrichMenu(state, filters);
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

    return mutateState((draft) => {
      const cat = draft.categories.find((c) => c.id === Number(category_id));
      if (!cat) {
        throw new StoreError('ไม่พบหมวดหมู่อาหารที่เลือก', 400);
      }
      draft.counters.menu_items += 1;
      const item = {
        id: draft.counters.menu_items,
        category_id: Number(category_id),
        name: String(name).trim(),
        description: String(description).trim(),
        price: Number(price),
        image_url: String(image_url).trim(),
        is_popular: Boolean(is_popular),
        is_spicy: Boolean(is_spicy),
        is_available: Boolean(is_available),
        options: Array.isArray(options) ? options : [],
      };
      draft.menu_items.push(item);
      return {
        value: normalizeMenuItem({
          ...item,
          category_name: cat.name,
          category_slug: cat.slug,
        }),
      };
    });
  },

  async updateMenuItem(id, payload) {
    const numId = Number(id);
    return mutateState((draft) => {
      const existing = draft.menu_items.find((m) => m.id === numId);
      if (!existing) {
        throw new StoreError('ไม่พบเมนูที่ต้องการแก้ไข', 404);
      }
      existing.category_id =
        payload.category_id !== undefined ? Number(payload.category_id) : existing.category_id;
      existing.name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
      existing.description =
        payload.description !== undefined
          ? String(payload.description).trim()
          : existing.description;
      existing.price = payload.price !== undefined ? Number(payload.price) : existing.price;
      existing.image_url =
        payload.image_url !== undefined ? String(payload.image_url).trim() : existing.image_url;
      existing.is_popular =
        payload.is_popular !== undefined ? Boolean(payload.is_popular) : existing.is_popular;
      existing.is_spicy =
        payload.is_spicy !== undefined ? Boolean(payload.is_spicy) : existing.is_spicy;
      existing.is_available =
        payload.is_available !== undefined ? Boolean(payload.is_available) : existing.is_available;
      if (payload.options !== undefined) {
        existing.options = Array.isArray(payload.options) ? payload.options : [];
      }
      const cat = draft.categories.find((c) => c.id === existing.category_id);
      return {
        value: normalizeMenuItem({
          ...existing,
          category_name: cat?.name || '',
          category_slug: cat?.slug || '',
        }),
      };
    });
  },

  async toggleMenuAvailability(id, isAvailable) {
    const numId = Number(id);
    return mutateState((draft) => {
      const existing = draft.menu_items.find((m) => m.id === numId);
      if (!existing) {
        throw new StoreError('ไม่พบเมนู', 404);
      }
      existing.is_available =
        isAvailable !== undefined ? Boolean(isAvailable) : !existing.is_available;
      const cat = draft.categories.find((c) => c.id === existing.category_id);
      return {
        value: normalizeMenuItem({
          ...existing,
          category_name: cat?.name || '',
          category_slug: cat?.slug || '',
        }),
      };
    });
  },

  async deleteMenuItem(id) {
    const numId = Number(id);
    return mutateState((draft) => {
      const idx = draft.menu_items.findIndex((m) => m.id === numId);
      if (idx === -1) {
        throw new StoreError('ไม่พบเมนู', 404);
      }
      draft.menu_items.splice(idx, 1);
      return { value: { deleted: true, id: numId } };
    });
  },

  async getTables({ includeTokens = false } = {}) {
    let { state } = await readState();
    const missingToken = state.tables.some((t) => !t.qr_token);
    if (missingToken) {
      await mutateState((draft) => {
        const ts = nowIso();
        let changed = false;
        for (const t of draft.tables) {
          if (!t.qr_token) {
            t.qr_token = generateQrToken();
            t.qr_updated_at = ts;
            changed = true;
          }
        }
        return changed ? { value: true } : { abort: true, value: false };
      });
      ({ state } = await readState({ bypassCache: true }));
    }
    const enriched = enrichTables(state);
    return includeTokens ? enriched : enriched.map(stripTableSecrets);
  },

  async getTableSession(code, { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    let { state } = await readState();
    let table = state.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
    if (!table) return null;

    if (!table.qr_token) {
      await this.getTables({ includeTokens: true });
      ({ state } = await readState({ bypassCache: true }));
      table = state.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
      if (!table) return null;
    }

    if (!bypassAuth) {
      assertValidQrToken(table, qrToken);
      if (table.status === 'available') {
        const updatedTable = await mutateState((draft) => {
          const target = draft.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
          if (!target) throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
          assertValidQrToken(target, qrToken);
          if (target.status !== 'available') {
            return { abort: true, value: target };
          }
          const ts = nowIso();
          target.status = 'occupied';
          target.seated_at = ts;
          draft.counters.order_audit_logs += 1;
          draft.order_audit_logs.push({
            id: draft.counters.order_audit_logs,
            order_id: 0,
            order_code: `QR-${target.table_code}`,
            table_code: target.table_code,
            action: 'table_checked_in',
            from_status: 'available',
            to_status: 'occupied',
            staff_name: `ลูกค้าสแกน QR โต๊ะ ${target.table_code}`,
            staff_role: 'customer',
            created_at: ts,
          });
          return { value: { ...target } };
        });
        table = updatedTable;
      }
    }

    const orders = state.orders
      .filter(
        (o) =>
          o.table_code === table.table_code &&
          !o.session_closed &&
          o.order_status !== 'cancelled'
      )
      .sort((a, b) => a.round_number - b.round_number || a.id - b.id)
      .map((o) => normalizeOrder(o));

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

    return mutateState((draft) => {
      if (draft.tables.some((t) => t.table_code.toUpperCase() === normalized)) {
        throw new StoreError(`โต๊ะ ${normalized} มีอยู่ในระบบแล้ว`, 409);
      }
      const ts = nowIso();
      draft.counters.tables += 1;
      const created = {
        id: draft.counters.tables,
        table_code: normalized,
        zone: String(zone).trim() || 'โซนหลัก',
        seats: Math.max(1, Number(seats) || 4),
        status: 'available',
        qr_token: generateQrToken(),
        qr_updated_at: ts,
      };
      draft.tables.push(created);
      return { value: created };
    });
  },

  async deleteTable(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    return mutateState((draft) => {
      const idx = draft.tables.findIndex((t) => t.table_code.toUpperCase() === cleanCode);
      if (idx === -1) {
        throw new StoreError(`ไม่พบโต๊ะ ${cleanCode}`, 404);
      }
      const table = draft.tables[idx];
      const hasActiveOrder = draft.orders.some(
        (o) =>
          o.table_code === table.table_code &&
          !o.session_closed &&
          o.order_status !== 'cancelled'
      );
      if (table.status !== 'available' || hasActiveOrder) {
        throw new StoreError(
          `โต๊ะ ${table.table_code} กำลังมีลูกค้าหรือบิลค้างอยู่ กรุณาเช็คบิลและเคลียร์โต๊ะก่อนลบครับ`,
          400
        );
      }
      draft.tables.splice(idx, 1);
      const ts = nowIso();
      draft.counters.order_audit_logs += 1;
      draft.order_audit_logs.push({
        id: draft.counters.order_audit_logs,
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
      return { value: { deleted: true, table_code: table.table_code } };
    });
  },

  async rotateTableQr(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    return mutateState((draft) => {
      const table = draft.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
      if (!table) {
        throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
      }
      const ts = nowIso();
      table.qr_token = generateQrToken();
      table.qr_updated_at = ts;
      draft.counters.order_audit_logs += 1;
      draft.order_audit_logs.push({
        id: draft.counters.order_audit_logs,
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated',
        from_status: '',
        to_status: table.qr_token.slice(0, 6),
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });
      return {
        value: {
          table_code: table.table_code,
          qr_token: table.qr_token,
          qr_updated_at: table.qr_updated_at,
        },
      };
    });
  },

  async payTableBill(code, payment_method = 'promptpay', { qrToken = '', bypassAuth = false } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    return mutateState((draft) => {
      const table = draft.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
      if (!table) {
        throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
      }
      if (!table.qr_token) {
        table.qr_token = generateQrToken();
      }
      if (!bypassAuth) {
        assertValidQrToken(table, qrToken);
      }
      const unpaid = draft.orders.filter(
        (o) =>
          o.table_code === table.table_code &&
          !o.session_closed &&
          o.order_status !== 'cancelled' &&
          o.payment_status !== 'paid'
      );
      if (unpaid.length === 0) {
        throw new StoreError('ไม่มีรายการค้างชำระสำหรับโต๊ะนี้', 400);
      }

      const isCash = payment_method === 'cash';
      const nextPayStatus = isCash ? 'pending' : 'paid';
      const nextTableStatus = isCash ? 'billing' : 'occupied';
      const ts = nowIso();

      for (const o of unpaid) {
        o.payment_method = payment_method;
        o.payment_status = nextPayStatus;
        o.updated_at = ts;
      }
      table.status = nextTableStatus;

      // Rotate QR token on every checkout so previous printed QR slips expire immediately
      table.qr_token = generateQrToken();
      table.qr_updated_at = ts;

      draft.counters.order_audit_logs += 1;
      draft.order_audit_logs.push({
        id: draft.counters.order_audit_logs,
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated_checkout',
        from_status: payment_method,
        to_status: table.qr_token.slice(0, 6),
        staff_name: `เช็คบิลโต๊ะ ${table.table_code}`,
        staff_role: 'system',
        created_at: ts,
      });

      if (isCash) {
        draft.counters.service_calls += 1;
        draft.service_calls.push({
          id: draft.counters.service_calls,
          table_code: table.table_code,
          request_type: 'check_bill',
          note: 'ลูกค้าเลือกชำระเงินสดที่เคาน์เตอร์/โต๊ะ',
          status: 'pending',
          created_at: ts,
        });
      }

      const totalPaid = Number(
        unpaid.reduce((sum, r) => sum + Number(r.total_amount || 0), 0).toFixed(2)
      );
      return {
        value: {
          table_code: table.table_code,
          payment_method,
          payment_status: nextPayStatus,
          paid_orders_count: unpaid.length,
          total_amount: totalPaid,
          reference_code: `SAILOM-${Date.now().toString().slice(-6)}`,
          qr_rotated: true,
        },
      };
    });
  },

  async clearTable(code, staff) {
    const cleanCode = String(code || '').trim().toUpperCase();
    return mutateState((draft) => {
      const table = draft.tables.find((t) => t.table_code.toUpperCase() === cleanCode);
      if (!table) {
        throw new StoreError('ไม่พบโต๊ะที่ระบุ', 404);
      }
      const ts = nowIso();
      for (const o of draft.orders) {
        if (o.table_code === table.table_code && !o.session_closed) {
          o.session_closed = true;
          if (o.order_status !== 'cancelled') {
            o.payment_status = 'paid';
          }
          if (o.order_status !== 'served' && o.order_status !== 'cancelled') {
            o.order_status = 'served';
          }
          o.updated_at = ts;
        }
      }
      for (const c of draft.service_calls) {
        if (c.table_code === table.table_code && c.status === 'pending') {
          c.status = 'resolved';
        }
      }
      table.status = 'available';
      table.seated_at = '';
      // Always rotate QR token when staff clears/resets a table for the next guests
      table.qr_token = generateQrToken();
      table.qr_updated_at = ts;

      draft.counters.order_audit_logs += 1;
      draft.order_audit_logs.push({
        id: draft.counters.order_audit_logs,
        order_id: 0,
        order_code: `QR-${table.table_code}`,
        table_code: table.table_code,
        action: 'qr_rotated_clear',
        from_status: '',
        to_status: table.qr_token.slice(0, 6),
        staff_name: staff?.display_name || 'ระบบ',
        staff_role: staff?.role || 'staff',
        created_at: ts,
      });

      return {
        value: {
          cleared: true,
          table_code: table.table_code,
          qr_token: table.qr_token,
          qr_updated_at: table.qr_updated_at,
        },
      };
    });
  },

  async getOrders(filters) {
    const { state } = await readState();
    return filterOrders(state, filters);
  },

  async createOrder({ table_code, qr_token, items, customer_note = '' }) {
    if (!table_code) {
      throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนสั่งอาหาร', 400);
    }
    const normalizedCode = String(table_code).trim().toUpperCase();

    return mutateState((draft) => {
      const table = draft.tables.find((t) => t.table_code.toUpperCase() === normalizedCode);
      if (!table) {
        throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
      }
      if (!table.qr_token) {
        table.qr_token = generateQrToken();
      }
      assertValidQrToken(table, qr_token);
      if (!draft.restaurant_settings.is_open) {
        throw new StoreError('ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว', 400);
      }

      const menuById = new Map(draft.menu_items.map((m) => [m.id, m]));
      const { validatedItems, subtotal, serviceCharge, vatAmount, totalAmount } =
        validateAndBuildOrderItems(menuById, items, draft.restaurant_settings);

      const maxRound = draft.orders
        .filter(
          (o) =>
            o.table_code === table.table_code &&
            !o.session_closed &&
            o.order_status !== 'cancelled'
        )
        .reduce((max, o) => Math.max(max, Number(o.round_number || 0)), 0);

      draft.counters.orders += 1;
      const orderId = draft.counters.orders;
      const orderCode = formatOrderCode(orderId);
      const ts = nowIso();

      const orderItems = validatedItems.map((it) => {
        draft.counters.order_items += 1;
        return {
          id: draft.counters.order_items,
          order_id: orderId,
          menu_item_id: it.menu_item_id,
          item_name: it.item_name,
          unit_price: it.unit_price,
          quantity: it.quantity,
          selected_options: it.selected_options,
          item_note: it.item_note,
        };
      });

      const createdOrder = {
        id: orderId,
        order_code: orderCode,
        table_id: table.id,
        table_code: table.table_code,
        round_number: maxRound + 1,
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
        items: orderItems,
      };

      draft.orders.push(createdOrder);
      table.status = 'occupied';

      draft.counters.order_audit_logs += 1;
      draft.order_audit_logs.push({
        id: draft.counters.order_audit_logs,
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

      return { value: normalizeOrder(createdOrder) };
    });
  },

  async updateOrderStatus(id, { order_status, payment_status }, staff) {
    const numId = Number(id);
    const allowedStatuses = ['received', 'preparing', 'ready', 'served', 'cancelled'];
    if (order_status && !allowedStatuses.includes(order_status)) {
      throw new StoreError('สถานะออเดอร์ไม่ถูกต้อง', 400);
    }

    return mutateState((draft) => {
      const existing = draft.orders.find((o) => o.id === numId);
      if (!existing) {
        throw new StoreError('ไม่พบออเดอร์', 404);
      }

      const prevStatus = existing.order_status;
      const nextStatus = order_status || prevStatus;
      const nextPayment = payment_status || existing.payment_status;
      const ts = nowIso();

      existing.order_status = nextStatus;
      existing.payment_status = nextPayment;
      existing.updated_at = ts;

      if (nextStatus !== prevStatus) {
        draft.counters.order_audit_logs += 1;
        draft.order_audit_logs.push({
          id: draft.counters.order_audit_logs,
          order_id: existing.id,
          order_code: existing.order_code,
          table_code: existing.table_code,
          action: 'status_change',
          from_status: prevStatus,
          to_status: nextStatus,
          staff_name: staff?.display_name || 'ระบบ',
          staff_role: staff?.role || '',
          created_at: ts,
        });
      }

      return { value: normalizeOrder(existing) };
    });
  },

  async getServiceCalls(status = 'pending') {
    const { state } = await readState();
    return state.service_calls
      .filter((c) => !status || status === 'all' || c.status === status)
      .sort((a, b) => b.id - a.id)
      .slice(0, 50);
  },

  async createServiceCall({ table_code, qr_token, request_type = 'call_staff', note = '' }) {
    if (!table_code) {
      throw new StoreError('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะก่อนเรียกพนักงาน', 400);
    }
    const normalizedCode = String(table_code).trim().toUpperCase();

    return mutateState((draft) => {
      const table = draft.tables.find((t) => t.table_code.toUpperCase() === normalizedCode);
      if (!table) {
        throw new StoreError(`ไม่พบโต๊ะหมายเลข ${normalizedCode}`, 404);
      }
      if (!table.qr_token) {
        table.qr_token = generateQrToken();
      }
      assertValidQrToken(table, qr_token);
      const ts = nowIso();
      draft.counters.service_calls += 1;
      const created = {
        id: draft.counters.service_calls,
        table_code: normalizedCode,
        request_type,
        note: String(note || '').trim(),
        status: 'pending',
        created_at: ts,
      };
      draft.service_calls.push(created);

      if (request_type === 'check_bill') {
        const table = draft.tables.find((t) => t.table_code.toUpperCase() === normalizedCode);
        if (table) table.status = 'billing';
      }
      return { value: created };
    });
  },

  async resolveServiceCall(id) {
    const numId = Number(id);
    return mutateState((draft) => {
      const existing = draft.service_calls.find((c) => c.id === numId);
      if (!existing) {
        throw new StoreError('ไม่พบรายการเรียกพนักงาน', 404);
      }
      existing.status = 'resolved';
      return { value: { ...existing } };
    });
  },

  async authenticateStaff({ username, pin }) {
    const cleanPin = String(pin || '').trim();
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!cleanPin) {
      throw new StoreError('กรุณากรอกรหัส PIN พนักงาน', 400);
    }

    const { state } = await readState();
    const activeStaff = state.staff_users.filter((u) => u.is_active);
    let matched = null;

    if (cleanUser) {
      const candidate = activeStaff.find((u) => u.username.toLowerCase() === cleanUser);
      if (candidate && verifyPin(cleanPin, candidate.pin_hash)) {
        matched = candidate;
      }
    } else {
      const matches = activeStaff.filter((u) => verifyPin(cleanPin, u.pin_hash));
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
    const { state } = await readState();
    return [...state.staff_users]
      .sort((a, b) => a.id - b.id)
      .map((u) => ({
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        role: u.role,
        is_active: Boolean(u.is_active),
        created_at: u.created_at,
      }));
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

    return mutateState((draft) => {
      if (draft.staff_users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
        throw new StoreError(`ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว`, 409);
      }
      draft.counters.staff_users += 1;
      const created = {
        id: draft.counters.staff_users,
        username: cleanUser,
        display_name: cleanName,
        role,
        pin_hash: hashPin(cleanPin),
        is_active: true,
        created_at: nowIso(),
      };
      draft.staff_users.push(created);
      return {
        value: {
          id: created.id,
          username: created.username,
          display_name: created.display_name,
          role: created.role,
          is_active: true,
          created_at: created.created_at,
        },
      };
    });
  },

  async deleteStaffUser(id, actingStaffId) {
    const numId = Number(id);
    if (numId === Number(actingStaffId)) {
      throw new StoreError('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้', 400);
    }

    return mutateState((draft) => {
      const idx = draft.staff_users.findIndex((u) => u.id === numId);
      if (idx === -1) {
        throw new StoreError('ไม่พบบัญชีพนักงาน', 404);
      }
      const target = draft.staff_users[idx];
      if (target.role === 'owner') {
        const ownerCount = draft.staff_users.filter(
          (u) => u.role === 'owner' && u.is_active
        ).length;
        if (ownerCount <= 1) {
          throw new StoreError('ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ', 400);
        }
      }
      draft.staff_users.splice(idx, 1);
      return { value: { deleted: true, id: numId } };
    });
  },

  async getAdminStats() {
    const { state } = await readState();
    return computeStatsFromLists({
      orders: state.orders,
      tables: state.tables,
      serviceCalls: state.service_calls,
      settings: state.restaurant_settings,
    });
  },

  async getAdminAnalytics() {
    const { state } = await readState();
    const sortedLogs = [...state.order_audit_logs].sort((a, b) => b.id - a.id);
    return computeAnalyticsFromLists({
      orders: state.orders,
      auditLogs: sortedLogs,
    });
  },

  async getAdminAuditLogs() {
    const { state } = await readState();
    return [...state.order_audit_logs].sort((a, b) => b.id - a.id).slice(0, 40);
  },

  async getAdminDashboard({ staffRole, historyStatus = 'all', historySearch = '' }) {
    let { state } = await readState();
    if (state.tables.some((t) => !t.qr_token)) {
      await this.getTables({ includeTokens: true });
      ({ state } = await readState({ bypassCache: true }));
    }
    const canManageTables = staffRole === 'owner' || staffRole === 'staff';
    const isOwner = staffRole === 'owner';

    const stats = computeStatsFromLists({
      orders: state.orders,
      tables: state.tables,
      serviceCalls: state.service_calls,
      settings: state.restaurant_settings,
    });
    const activeOrders = filterOrders(state, { activeOnly: true });
    const serviceCalls = state.service_calls
      .filter((c) => c.status === 'pending')
      .sort((a, b) => b.id - a.id)
      .slice(0, 50);
    const tables = enrichTables(state);
    const menu = enrichMenu(state);
    const restaurant = {
      ...state.restaurant_settings,
      is_open: Boolean(state.restaurant_settings.is_open),
    };

    const sortedLogs = [...state.order_audit_logs].sort((a, b) => b.id - a.id);

    return {
      stats,
      activeOrders,
      serviceCalls,
      tables,
      categories: menu.categories,
      menuItems: menu.items,
      restaurant,
      historyOrders: canManageTables
        ? filterOrders(state, { status: historyStatus, search: historySearch })
        : [],
      analytics: canManageTables
        ? computeAnalyticsFromLists({ orders: state.orders, auditLogs: sortedLogs })
        : null,
      staffUsers: isOwner
        ? [...state.staff_users]
            .sort((a, b) => a.id - b.id)
            .map((u) => ({
              id: u.id,
              username: u.username,
              display_name: u.display_name,
              role: u.role,
              is_active: Boolean(u.is_active),
              created_at: u.created_at,
            }))
        : [],
      storageBackend: 'vercel-blob',
      serverTime: nowIso(),
    };
  },
};
