import { NextResponse } from 'next/server';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  Expires: '0',
};

export function jsonNoStore(data, init = {}) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init.headers || {}),
    },
  });
}

export function jsonCached(data, { maxAge = 15, swr = 60, status = 200 } = {}) {
  return NextResponse.json(data, {
    status,
    headers: {
      'Cache-Control': `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=${swr}`,
    },
  });
}

export function apiError(message, status = 400) {
  return jsonNoStore({ error: message }, { status });
}

export async function readJsonObject(request) {
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}
