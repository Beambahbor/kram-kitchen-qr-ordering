import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

const TOKEN_SECRET = process.env.STAFF_AUTH_SECRET || 'sailom-bangpu-staff-secret-2026';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(pin), salt, 32);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signStaffToken(staff) {
  const payload = {
    id: staff.id,
    username: staff.username,
    display_name: staff.display_name,
    role: staff.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${encoded}.${sig}`;
}

export function verifyStaffToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireStaff(request, allowedRoles = null) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const staff = verifyStaffToken(token);

  if (!staff) {
    return {
      errorResponse: NextResponse.json(
        { error: 'กรุณาเข้าสู่ระบบพนักงานก่อนใช้งาน' },
        { status: 401 }
      ),
    };
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(staff.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'ตำแหน่งของคุณไม่มีสิทธิ์เข้าถึงส่วนนี้' },
        { status: 403 }
      ),
    };
  }

  return { staff };
}

// In-memory brute-force rate limiter per IP
const attemptsByIp = globalThis.__sailomLoginAttempts || new Map();
globalThis.__sailomLoginAttempts = attemptsByIp;

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

export function getClientIp(request) {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

export function isRateLimited(ip) {
  const entry = attemptsByIp.get(ip);
  if (!entry || Date.now() > entry.resetAt) return false;
  return entry.count >= MAX_ATTEMPTS;
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    attemptsByIp.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip) {
  attemptsByIp.delete(ip);
}
