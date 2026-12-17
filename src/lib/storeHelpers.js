import crypto from 'crypto';

export class StoreError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'StoreError';
    this.status = status;
  }
}

export function parsePositiveIntId(raw, label = 'รหัสรายการ') {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0 || num > 2147483647) {
    throw new StoreError(`${label}ไม่ถูกต้อง`, 400);
  }
  return num;
}

export function normalizeMenuItem(row) {
  if (!row) return null;
  let options = row.options;
  if (!Array.isArray(options)) {
    try {
      const parsed = JSON.parse(row.options_json || '[]');
      options = Array.isArray(parsed) ? parsed : [];
    } catch {
      options = [];
    }
  }
  return {
    id: Number(row.id),
    category_id: Number(row.category_id),
    category_name: row.category_name || '',
    category_slug: row.category_slug || '',
    name: row.name,
    description: row.description || '',
    price: Number(row.price),
    image_url: row.image_url || '',
    is_popular: Boolean(row.is_popular),
    is_spicy: Boolean(row.is_spicy),
    is_available: Boolean(row.is_available),
    options,
  };
}

export function normalizeOrderItem(it) {
  let selectedOptions = it.selected_options;
  if (!Array.isArray(selectedOptions)) {
    try {
      const parsed = JSON.parse(it.selected_options_json || '[]');
      selectedOptions = Array.isArray(parsed) ? parsed : [];
    } catch {
      selectedOptions = [];
    }
  }
  return {
    id: Number(it.id),
    order_id: Number(it.order_id),
    menu_item_id: it.menu_item_id !== null && it.menu_item_id !== undefined ? Number(it.menu_item_id) : null,
    item_name: it.item_name,
    unit_price: Number(it.unit_price),
    quantity: Number(it.quantity),
    selected_options: selectedOptions,
    item_note: it.item_note || '',
  };
}

export function normalizeOrder(order, items = null) {
  const rawItems = items ?? order.items ?? [];
  return {
    id: Number(order.id),
    order_code: order.order_code,
    table_id:
      order.table_id !== null && order.table_id !== undefined ? Number(order.table_id) : null,
    table_code: order.table_code,
    round_number: Number(order.round_number),
    subtotal: Number(order.subtotal),
    service_charge: Number(order.service_charge),
    vat_amount: Number(order.vat_amount),
    total_amount: Number(order.total_amount),
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    order_status: order.order_status,
    customer_note: order.customer_note || '',
    session_closed: Boolean(order.session_closed),
    created_at: order.created_at,
    updated_at: order.updated_at,
    items: rawItems.map(normalizeOrderItem),
  };
}

function getOptionGroupKey(group) {
  return String(group?.label || group?.group || group?.id || '').trim();
}

function safeCeil(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.ceil(Number(num.toFixed(6)));
}

export function validateAndBuildOrderItems(menuItemsById, reqItems, settings) {
  if (!Array.isArray(reqItems) || reqItems.length === 0) {
    throw new StoreError('กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการ', 400);
  }
  if (reqItems.length > 100) {
    throw new StoreError('สั่งอาหารได้สูงสุด 100 รายการต่อรอบออเดอร์', 400);
  }

  const validatedItems = [];
  let subtotal = 0;

  for (const reqItem of reqItems) {
    if (!reqItem || typeof reqItem !== 'object') {
      throw new StoreError('รูปแบบรายการอาหารไม่ถูกต้อง', 400);
    }
    const menuId = Number(reqItem.menu_item_id);
    const menuItem = menuItemsById.get(menuId);
    if (!menuItem) {
      throw new StoreError(`ไม่พบเมนูรหัส ${reqItem.menu_item_id}`, 400);
    }
    if (!menuItem.is_available) {
      throw new StoreError(`ขออภัย เมนู "${menuItem.name}" หมดชั่วคราว`, 400);
    }

    const rawQty = Number(reqItem.quantity);
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 99) {
      throw new StoreError(`จำนวนของ "${menuItem.name}" ต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 99`, 400);
    }
    const quantity = rawQty;
    const selectedOptions = Array.isArray(reqItem.selected_options) ? reqItem.selected_options : [];
    const optionGroups = Array.isArray(menuItem.options) ? menuItem.options : [];

    let optionsExtraPrice = 0;
    const sanitizedOptions = [];
    const selectedByGroup = new Map();

    for (const opt of selectedOptions) {
      const optLabel = String(opt?.label || '').trim();
      const optGroupName = String(opt?.group || '').trim();
      if (!optLabel) {
        throw new StoreError(`ตัวเลือกเพิ่มเติมของ "${menuItem.name}" ไม่ถูกต้อง`, 400);
      }

      let matchedGroup = null;
      let matchedChoice = null;

      if (optGroupName) {
        const targetGroup = optionGroups.find(
          (g) => getOptionGroupKey(g) === optGroupName || g.id === optGroupName
        );
        if (targetGroup) {
          const found = (targetGroup.choices || []).find((c) => c.label === optLabel);
          if (found) {
            matchedGroup = targetGroup;
            matchedChoice = found;
          }
        }
      }

      if (!matchedChoice) {
        for (const group of optionGroups) {
          const found = (group.choices || []).find((c) => c.label === optLabel);
          if (found) {
            matchedGroup = group;
            matchedChoice = found;
            break;
          }
        }
      }

      if (!matchedGroup || !matchedChoice) {
        throw new StoreError(
          `ไม่พบตัวเลือก "${optLabel}" สำหรับเมนู "${menuItem.name}"`,
          400
        );
      }

      const groupKey = getOptionGroupKey(matchedGroup);
      const chosenSet = selectedByGroup.get(groupKey) || new Set();
      if (chosenSet.has(matchedChoice.label)) {
        throw new StoreError(
          `เลือกตัวเลือก "${matchedChoice.label}" ซ้ำในเมนู "${menuItem.name}"`,
          400
        );
      }
      if (matchedGroup.type === 'single' && chosenSet.size >= 1) {
        throw new StoreError(
          `หมวด "${groupKey}" ของเมนู "${menuItem.name}" เลือกได้เพียง 1 ตัวเลือก`,
          400
        );
      }
      chosenSet.add(matchedChoice.label);
      selectedByGroup.set(groupKey, chosenSet);

      const matchedPrice = Math.max(0, Number(matchedChoice.price) || 0);
      optionsExtraPrice += matchedPrice;
      sanitizedOptions.push({
        group: groupKey,
        label: matchedChoice.label,
        price: matchedPrice,
      });
    }

    for (const group of optionGroups) {
      if (group.required) {
        const groupKey = getOptionGroupKey(group);
        const chosenSet = selectedByGroup.get(groupKey);
        if (!chosenSet || chosenSet.size === 0) {
          throw new StoreError(
            `กรุณาเลือก "${groupKey}" สำหรับเมนู "${menuItem.name}"`,
            400
          );
        }
      }
    }

    const unitPrice = Number(menuItem.price) + optionsExtraPrice;
    subtotal += unitPrice * quantity;

    validatedItems.push({
      menu_item_id: menuItem.id,
      item_name: menuItem.name,
      unit_price: unitPrice,
      quantity,
      selected_options: sanitizedOptions,
      selected_options_json: JSON.stringify(sanitizedOptions),
      item_note: String(reqItem.item_note || '').trim(),
    });
  }

  const scRate = Number(settings?.service_charge_rate ?? 10);
  const vatRate = Number(settings?.vat_rate ?? 7);
  const cleanSubtotal = safeCeil(subtotal);
  const serviceCharge = safeCeil((cleanSubtotal * scRate) / 100);
  const vatAmount = safeCeil(((cleanSubtotal + serviceCharge) * vatRate) / 100);
  const totalAmount = cleanSubtotal + serviceCharge + vatAmount;

  return {
    validatedItems,
    subtotal: cleanSubtotal,
    serviceCharge,
    vatAmount,
    totalAmount,
  };
}

export function formatOrderCode(num) {
  return `ORD-${String(num).padStart(4, '0')}`;
}

export function generateQrToken() {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

export function assertValidQrToken(table, qrToken) {
  const expected = String(table?.qr_token || '').trim().toUpperCase();
  const provided = String(qrToken || '').trim().toUpperCase();
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  const isValid =
    expectedBuf.length > 0 &&
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);
  if (!isValid) {
    throw new StoreError(
      'คิวอาร์โค้ดหมดอายุหรือไม่ถูกต้อง กรุณาสแกนคิวอาร์โค้ดใบใหม่จากพนักงานที่โต๊ะครับ',
      403
    );
  }
}

export function stripTableSecrets(table) {
  if (!table) return null;
  const { qr_token, ...safe } = table;
  return safe;
}
