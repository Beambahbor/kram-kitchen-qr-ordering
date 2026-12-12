const express = require('express');
const { db } = require('../db/database');
const { requireStaffAuth } = require('../middleware/staffAuth');

const router = express.Router();

function parseMenuItem(row) {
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

// GET /api/restaurant
router.get('/restaurant', (req, res) => {
  const settings = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
  res.json({
    ...settings,
    is_open: Boolean(settings.is_open),
  });
});

// PUT /api/restaurant (Owner only)
router.put('/restaurant', requireStaffAuth(['owner']), (req, res) => {
  const { name, tagline, service_charge_rate, vat_rate, is_open } = req.body;
  const current = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();

  db.prepare(`
    UPDATE restaurant_settings
    SET name = ?, tagline = ?, service_charge_rate = ?, vat_rate = ?, is_open = ?
    WHERE id = 1
  `).run(
    name ?? current.name,
    tagline ?? current.tagline,
    service_charge_rate !== undefined ? Number(service_charge_rate) : current.service_charge_rate,
    vat_rate !== undefined ? Number(vat_rate) : current.vat_rate,
    is_open !== undefined ? (is_open ? 1 : 0) : current.is_open
  );

  const updated = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
  res.json({ ...updated, is_open: Boolean(updated.is_open) });
});

// GET /api/menu
router.get('/menu', (req, res) => {
  const { category, search, includeUnavailable } = req.query;
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();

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
  const items = db.prepare(sql).all(...params).map(parseMenuItem);

  res.json({ categories, items });
});

// POST /api/menu (Owner only)
router.post('/menu', requireStaffAuth(['owner']), (req, res) => {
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
  } = req.body;

  if (!category_id || !name || price === undefined || Number(price) < 0) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อเมนู หมวดหมู่ และราคาให้ถูกต้อง' });
  }

  const result = db.prepare(`
    INSERT INTO menu_items (
      category_id, name, description, price, image_url,
      is_popular, is_spicy, is_available, options_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(category_id),
    name.trim(),
    description.trim(),
    Number(price),
    image_url.trim(),
    is_popular ? 1 : 0,
    is_spicy ? 1 : 0,
    is_available ? 1 : 0,
    JSON.stringify(options)
  );

  const created = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json(parseMenuItem(created));
});

// PUT /api/menu/:id (Owner only)
router.put('/menu/:id', requireStaffAuth(['owner']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบเมนูที่ต้องการแก้ไข' });

  const {
    category_id = existing.category_id,
    name = existing.name,
    description = existing.description,
    price = existing.price,
    image_url = existing.image_url,
    is_popular = Boolean(existing.is_popular),
    is_spicy = Boolean(existing.is_spicy),
    is_available = Boolean(existing.is_available),
    options,
  } = req.body;

  db.prepare(`
    UPDATE menu_items
    SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
        is_popular = ?, is_spicy = ?, is_available = ?, options_json = ?
    WHERE id = ?
  `).run(
    Number(category_id),
    String(name).trim(),
    String(description).trim(),
    Number(price),
    String(image_url).trim(),
    is_popular ? 1 : 0,
    is_spicy ? 1 : 0,
    is_available ? 1 : 0,
    options !== undefined ? JSON.stringify(options) : existing.options_json,
    id
  );

  const updated = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
    )
    .get(id);

  res.json(parseMenuItem(updated));
});

// PATCH /api/menu/:id/availability (Owner, Staff, Kitchen)
router.patch('/menu/:id/availability', requireStaffAuth(['owner', 'staff', 'kitchen']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบเมนู' });

  const nextVal = req.body.is_available !== undefined ? (req.body.is_available ? 1 : 0) : existing.is_available ? 0 : 1;
  db.prepare('UPDATE menu_items SET is_available = ? WHERE id = ?').run(nextVal, id);

  const updated = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
    )
    .get(id);

  res.json(parseMenuItem(updated));
});

// DELETE /api/menu/:id (Owner only)
router.delete('/menu/:id', requireStaffAuth(['owner']), (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'ไม่พบเมนู' });
  res.json({ deleted: true, id });
});

module.exports = router;
