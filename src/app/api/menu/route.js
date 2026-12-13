import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { parseMenuItem } from '@/lib/helpers';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const db = getDb();
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = searchParams.get('search');
  const includeUnavailable = searchParams.get('includeUnavailable');

  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();

  let sql = `
    SELECT m.*, c.name AS category_name, c.slug AS category_slug
    FROM menu_items m
    JOIN categories c ON c.id = m.category_id
    WHERE 1=1
  `;
  const params = [];

  if (category && category !== 'all') {
    sql += ' AND (c.slug = ? OR CAST(c.id AS TEXT) = ?)';
    params.push(category, category);
  }
  if (search && search.trim()) {
    sql += ' AND (m.name LIKE ? OR m.description LIKE ?)';
    const kw = `%${search.trim()}%`;
    params.push(kw, kw);
  }
  if (includeUnavailable === 'false') {
    sql += ' AND m.is_available = 1';
  }

  sql += ' ORDER BY m.is_popular DESC, c.sort_order ASC, m.id ASC';
  const items = db.prepare(sql).all(...params).map(parseMenuItem);

  return NextResponse.json({ categories, items });
}

export async function POST(request) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const {
    category_id,
    name,
    description = '',
    price,
    image_url = '',
    is_popular = false,
    is_spicy = false,
    is_available = true,
    options = [],
  } = body;

  if (!category_id || !name || price === undefined || Number(price) < 0) {
    return NextResponse.json(
      { error: 'กรุณากรอกชื่อเมนู หมวดหมู่ และราคาให้ถูกต้อง' },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = db
    .prepare(`
      INSERT INTO menu_items (
        category_id, name, description, price, image_url,
        is_popular, is_spicy, is_available, options_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(category_id),
      String(name).trim(),
      String(description).trim(),
      Number(price),
      String(image_url).trim(),
      is_popular ? 1 : 0,
      is_spicy ? 1 : 0,
      is_available ? 1 : 0,
      JSON.stringify(options)
    );

  const created = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  return NextResponse.json(parseMenuItem(created), { status: 201 });
}
