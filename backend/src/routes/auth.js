const express = require('express');
const { db } = require('../db/database');
const {
  hashPin,
  verifyPin,
  signStaffToken,
  requireStaffAuth,
} = require('../middleware/staffAuth');

const router = express.Router();

// Simple in-memory rate limiter for brute-force protection
const attemptsByIp = new Map();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false };
  }
  return { allowed: true };
}

function recordFailure(ip) {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    attemptsByIp.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip) {
  attemptsByIp.delete(ip);
}

// POST /api/auth/login
// Supports either { username, pin } OR quick PIN-only { pin } for fast counter login
router.post('/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip).allowed) {
    return res.status(429).json({
      error: 'ลองเข้าสู่ระบบผิดหลายครั้งเกินไป กรุณารอ 5 นาทีแล้วลองใหม่',
    });
  }

  const { username = '', pin = '' } = req.body || {};
  const cleanPin = String(pin).trim();
  const cleanUser = String(username).trim().toLowerCase();

  if (!cleanPin) {
    return res.status(400).json({ error: 'กรุณากรอกรหัส PIN พนักงาน' });
  }

  let matched = null;

  if (cleanUser) {
    const candidate = db
      .prepare('SELECT * FROM staff_users WHERE LOWER(username) = ? AND is_active = 1')
      .get(cleanUser);
    if (candidate && verifyPin(cleanPin, candidate.pin_hash)) {
      matched = candidate;
    }
  } else {
    // PIN-only quick keypad login
    const allActive = db.prepare('SELECT * FROM staff_users WHERE is_active = 1').all();
    const matches = allActive.filter((u) => verifyPin(cleanPin, u.pin_hash));
    if (matches.length === 1) {
      matched = matches[0];
    } else if (matches.length > 1) {
      return res.status(400).json({ error: 'พบพนักงานที่ใช้ PIN ซ้ำกัน กรุณาระบุชื่อผู้ใช้ด้วย' });
    }
  }

  if (!matched) {
    recordFailure(ip);
    return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัส PIN ไม่ถูกต้อง' });
  }

  clearFailures(ip);
  const token = signStaffToken(matched);
  res.json({
    token,
    staff: {
      id: matched.id,
      username: matched.username,
      display_name: matched.display_name,
      role: matched.role,
    },
  });
});

// GET /api/auth/me
router.get('/me', requireStaffAuth(), (req, res) => {
  res.json({ staff: req.staff });
});

// GET /api/auth/staff (Owner only)
router.get('/staff', requireStaffAuth(['owner']), (req, res) => {
  const rows = db
    .prepare(
      'SELECT id, username, display_name, role, is_active, created_at FROM staff_users ORDER BY id ASC'
    )
    .all();
  res.json(rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })));
});

// POST /api/auth/staff (Owner only)
router.post('/staff', requireStaffAuth(['owner']), (req, res) => {
  const { username, display_name, role = 'staff', pin } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanName = String(display_name || '').trim();
  const cleanPin = String(pin || '').trim();

  if (!cleanUser || !/^[a-z0-9_.-]{2,30}$/.test(cleanUser)) {
    return res.status(400).json({ error: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 2–30 ตัว' });
  }
  if (!cleanName) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อแสดงผลของพนักงาน' });
  }
  if (!/^\d{4,6}$/.test(cleanPin)) {
    return res.status(400).json({ error: 'รหัส PIN ต้องเป็นตัวเลข 4–6 หลัก' });
  }
  if (!['owner', 'staff', 'kitchen'].includes(role)) {
    return res.status(400).json({ error: 'ตำแหน่งงานไม่ถูกต้อง' });
  }

  const exists = db.prepare('SELECT id FROM staff_users WHERE LOWER(username) = ?').get(cleanUser);
  if (exists) {
    return res.status(409).json({ error: `ชื่อผู้ใช้ "${cleanUser}" มีอยู่ในระบบแล้ว` });
  }

  const resInsert = db
    .prepare(
      'INSERT INTO staff_users (username, display_name, role, pin_hash, is_active) VALUES (?, ?, ?, ?, 1)'
    )
    .run(cleanUser, cleanName, role, hashPin(cleanPin));

  const created = db
    .prepare('SELECT id, username, display_name, role, is_active, created_at FROM staff_users WHERE id = ?')
    .get(Number(resInsert.lastInsertRowid));

  res.status(201).json({ ...created, is_active: Boolean(created.is_active) });
});

// DELETE /api/auth/staff/:id (Owner only)
router.delete('/staff/:id', requireStaffAuth(['owner']), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.staff.id) {
    return res.status(400).json({ error: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' });
  }
  const target = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'ไม่พบบัญชีพนักงาน' });
  }
  if (target.role === 'owner') {
    const ownerCount = db
      .prepare(`SELECT COUNT(*) AS count FROM staff_users WHERE role = 'owner' AND is_active = 1`)
      .get().count;
    if (ownerCount <= 1) {
      return res.status(400).json({ error: 'ต้องมีบัญชีผู้จัดการร้านอย่างน้อย 1 บัญชีในระบบ' });
    }
  }

  db.prepare('DELETE FROM staff_users WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

module.exports = router;
