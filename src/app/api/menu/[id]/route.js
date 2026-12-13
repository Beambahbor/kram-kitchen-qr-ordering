import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { parseMenuItem } from '@/lib/helpers';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(request, context) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  if (!existing) {
    return NextResponse.json({ error: 'ไม่พบเมนูที่ต้องการแก้ไข' }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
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
  } = body;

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

  return NextResponse.json(parseMenuItem(updated));
}

export async function DELETE(request, context) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  const db = getDb();
  const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  if (result.changes === 0) {
    return NextResponse.json({ error: 'ไม่พบเมนู' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id });
}
