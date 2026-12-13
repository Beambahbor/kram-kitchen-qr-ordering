import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(id);
  if (!existing) {
    return NextResponse.json({ error: 'ไม่พบรายการเรียกพนักงาน' }, { status: 404 });
  }

  db.prepare(`UPDATE service_calls SET status = 'resolved' WHERE id = ?`).run(id);
  const updated = db.prepare('SELECT * FROM service_calls WHERE id = ?').get(id);
  return NextResponse.json(updated);
}
