import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireStaff(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const logs = db.prepare('SELECT * FROM order_audit_logs ORDER BY id DESC LIMIT 40').all();
  return NextResponse.json(logs);
}
