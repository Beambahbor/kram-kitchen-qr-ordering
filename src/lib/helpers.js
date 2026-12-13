export function parseMenuItem(row) {
  if (!row) return null;
  let options = [];
  try {
    options = JSON.parse(row.options_json || '[]');
  } catch {
    options = [];
  }
  return {
    ...row,
    is_popular: Boolean(row.is_popular),
    is_spicy: Boolean(row.is_spicy),
    is_available: Boolean(row.is_available),
    options,
  };
}

export function attachOrderItems(db, orders) {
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
