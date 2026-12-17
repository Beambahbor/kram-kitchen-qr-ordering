import crypto from 'node:crypto';
import { jsonNoStore } from './http.js';
import { getStore } from './store.js';
export {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  getPasswordChecks,
} from './passwordHash.js';

export const STAFF_COOKIE_NAME = 'sailom_staff_session';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const TOKEN_TTL_SECONDS = Math.floor(TOKEN_TTL_MS / 1000);

function getTokenSecret() {
  const secret = process.env.STAFF_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('STAFF_AUTH_SECRET environment variable must be set (minimum 32 characters)');
  }
  return secret;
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

export function buildStaffSessionCookie(token) {
  const parts = [
    `${STAFF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${TOKEN_TTL_SECONDS}`,
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearStaffSessionCookie() {
  const parts = [
    `${STAFF_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function parseCookieValue(cookieHeader, name) {
  if (!cookieHeader) return '';
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(eqIdx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

export function extractStaffToken(request) {
  const header = request.headers.get('authorization') || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  return parseCookieValue(request.headers.get('cookie') || '', STAFF_COOKIE_NAME);
}

export function computePasswordFingerprint(passwordHash) {
  if (!passwordHash || typeof passwordHash !== 'string') return '';
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

export function signStaffToken(staff) {
  const secret = getTokenSecret();
  const payload = {
    id: staff.id,
    username: staff.username,
    display_name: staff.display_name,
    role: staff.role,
    pf: computePasswordFingerprint(staff.password_hash),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${encoded}.${sig}`;
}

export function verifyStaffToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  let secret;
  try {
    secret = getTokenSecret();
  } catch {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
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

export async function requireStaff(request, allowedRoles = null) {
  const token = extractStaffToken(request);
  const payload = verifyStaffToken(token);

  if (!payload || !Number.isInteger(Number(payload.id))) {
    return {
      errorResponse: jsonNoStore(
        { error: 'กรุณาเข้าสู่ระบบพนักงานก่อนใช้งาน' },
        { status: 401 }
      ),
    };
  }

  let liveStaff = null;
  try {
    liveStaff = await getStore().getActiveStaffById(Number(payload.id));
  } catch {
    return {
      errorResponse: jsonNoStore(
        { error: 'ไม่สามารถตรวจสอบสิทธิ์พนักงานได้ในขณะนี้' },
        { status: 503 }
      ),
    };
  }

  if (!liveStaff) {
    return {
      errorResponse: jsonNoStore(
        { error: 'เซสชันพนักงานหมดอายุหรือบัญชีถูกปิดใช้งานแล้ว' },
        { status: 401 }
      ),
    };
  }

  // Revoke sessions immediately when staff password has been rotated
  if (payload.pf && liveStaff.password_hash) {
    const expectedPf = computePasswordFingerprint(liveStaff.password_hash);
    if (payload.pf !== expectedPf) {
      return {
        errorResponse: jsonNoStore(
          { error: 'รหัสผ่านถูกเปลี่ยนแปลงแล้ว กรุณาเข้าสู่ระบบใหม่' },
          { status: 401 }
        ),
      };
    }
  }

  const { password_hash: _ignoredHash, ...safeStaff } = liveStaff;

  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(safeStaff.role)
  ) {
    return {
      errorResponse: jsonNoStore(
        { error: 'ตำแหน่งของคุณไม่มีสิทธิ์เข้าถึงส่วนนี้' },
        { status: 403 }
      ),
    };
  }

  return { staff: safeStaff };
}

// In-memory brute-force rate limiter per IP with bounded eviction
const attemptsByIp = globalThis.__sailomLoginAttempts || new Map();
globalThis.__sailomLoginAttempts = attemptsByIp;

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;
const MAX_TRACKED_KEYS = 500;

function pruneExpiredAttempts(now) {
  for (const [key, entry] of attemptsByIp) {
    if (now > entry.resetAt) {
      attemptsByIp.delete(key);
    }
  }
  while (attemptsByIp.size > MAX_TRACKED_KEYS) {
    const oldestKey = attemptsByIp.keys().next().value;
    if (oldestKey === undefined) break;
    attemptsByIp.delete(oldestKey);
  }
}

export function getClientIp(request) {
  const vercelIp = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const parts = xff
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return 'unknown';
}

export function isRateLimited(ip) {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry) return false;
  if (now > entry.resetAt) {
    attemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  if (attemptsByIp.size >= MAX_TRACKED_KEYS) {
    pruneExpiredAttempts(now);
  }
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
