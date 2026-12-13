import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireStaff(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');

  let sql = 'SELECT * FROM service_calls';
  const params = [];
  if (status && status !== 'all') {
    sql += ' WHERE status = ?';
    params.push(status);
  }
  sql += ' ORDER BY id DESC LIMIT 50';
  return NextResponse.json(db.prepare(sql).all(...params));
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { table_code, request_type = 'call_staff', note = '' } = body;
  if (!table_code) {
    return NextResponse.json({ error: 'กรุณาระบุเลขโต๊ะ' }, { status: 400 });
  }

  const db = getDb();
  const normalizedCode = String(table_code).trim().toUpperCase();
  const result = db
    .prepare(
      `INSERT INTO service_calls (table_code, request_type, note, status) VALUES (?, ?, ?, 'pending')`
    )
    .run(normalizedCode, request_type, String(note).trim());

  if (request_type === 'check_bill') {
    db.prepare(`UPDATE tables SET status = 'billing' WHERE UPPER(table_code) = ?`).run(
      normalizedCode
    );
  }

  const created = db
    .prepare('SELECT * FROM service_calls WHERE id = ?')
    .get(Number(result.lastInsertRowid));
  return NextResponse.json(created, { status: 201 });
}
