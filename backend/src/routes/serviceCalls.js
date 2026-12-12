const express = require('express');
const { db } = require('../db/database');
const { requireStaffAuth } = require('../middleware/staffAuth');

const router = express.Router();

// GET /api/service-calls (Staff only)
router.get('/', requireStaffAuth(), (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM service_calls';
  const params = [];
  if (status && status !== 'all') {
    sql += ' WHERE status = ?';
    params.push(status);
  }
  sql += ' ORDER BY id DESC LIMIT 50';
  res.json(db.prepare(sql).all(...params));
});

// POST /api/service-calls
router.post('/', (req, res) => {
  const { table_code, request_type = 'call_staff', note = '' } = req.body;
  if (!table_code) {
    return res.status(400).json({ error: 'กรุณาระบุเลขโต๊ะ' });
  }

  const normalizedCode = table_code.trim().toUpperCase();
  const result = db
    .prepare(
      `INSERT INTO service_calls (table_code, request_type, note, status) VALUES (?, ?, ?, 'pending')`
    )
    .run(normalizedCode, request_type, String(note).trim());

  if (request_type === 'check_bill') {
    db.prepare(`UPDATE tables SET status = 'billing' WHERE UPPER(table_code) = ?`).run(normalizedCode);
  }

  const created = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json(created);
});

// PATCH /api/service-calls/:id/resolve (Staff only)
router.patch('/:id/resolve', requireStaffAuth(['owner', 'staff', 'kitchen']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'ไม่พบรายการเรียกพนักงาน' });

  db.prepare(`UPDATE service_calls SET status = 'resolved' WHERE id = ?`).run(id);
  const updated = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(id);
  res.json(updated);
});

module.exports = router;
