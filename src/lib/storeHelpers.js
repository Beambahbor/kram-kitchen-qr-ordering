import crypto from 'crypto';

export class StoreError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'StoreError';
    this.status = status;
  }
}

export function normalizeMenuItem(row) {
  if (!row) return null;
  let options = row.options;
  if (!Array.isArray(options)) {
    try {
      options = JSON.parse(row.options_json || '[]');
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
      selectedOptions = JSON.parse(it.selected_options_json || '[]');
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
    table_id: Number(order.table_id),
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

export function validateAndBuildOrderItems(menuItemsById, reqItems, settings) {
  if (!Array.isArray(reqItems) || reqItems.length === 0) {
    throw new StoreError('กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการ', 400);
  }

  const validatedItems = [];
  let subtotal = 0;

  for (const reqItem of reqItems) {
    const menuId = Number(reqItem.menu_item_id);
    const menuItem = menuItemsById.get(menuId);
    if (!menuItem) {
      throw new StoreError(`ไม่พบเมนูรหัส ${reqItem.menu_item_id}`, 400);
    }
    if (!menuItem.is_available) {
      throw new StoreError(`ขออภัย เมนู "${menuItem.name}" หมดชั่วคราว`, 400);
    }

    const quantity = Math.max(1, Number(reqItem.quantity) || 1);
    const selectedOptions = Array.isArray(reqItem.selected_options) ? reqItem.selected_options : [];
    const optionGroups = Array.isArray(menuItem.options) ? menuItem.options : [];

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
      selected_options: sanitizedOptions,
      selected_options_json: JSON.stringify(sanitizedOptions),
      item_note: String(reqItem.item_note || '').trim(),
    });
  }

  const scRate = Number(settings?.service_charge_rate ?? 10);
  const vatRate = Number(settings?.vat_rate ?? 7);
  const cleanSubtotal = Math.ceil(subtotal);
  const serviceCharge = Math.ceil((cleanSubtotal * scRate) / 100);
  const vatAmount = Math.ceil(((cleanSubtotal + serviceCharge) * vatRate) / 100);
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
  return crypto.randomBytes(6).toString('hex').toUpperCase();
}

export function assertValidQrToken(table, qrToken) {
  const expected = String(table?.qr_token || '').trim().toUpperCase();
  const provided = String(qrToken || '').trim().toUpperCase();
  if (!expected || !provided || provided !== expected) {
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
