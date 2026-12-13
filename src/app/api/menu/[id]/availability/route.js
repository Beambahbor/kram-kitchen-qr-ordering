import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { parseMenuItem } from '@/lib/helpers';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { errorResponse } = requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  if (!existing) {
    return NextResponse.json({ error: 'ไม่พบเมนู' }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const nextVal =
    body.is_available !== undefined
      ? body.is_available
        ? 1
        : 0
      : existing.is_available
      ? 0
      : 1;

  db.prepare('UPDATE menu_items SET is_available = ? WHERE id = ?').run(nextVal, id);

  const updated = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
    )
    .get(id);

  return NextResponse.json(parseMenuItem(updated));
}
