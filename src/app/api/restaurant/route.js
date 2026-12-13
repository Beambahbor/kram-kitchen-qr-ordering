import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getDb();
  const settings = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
  return NextResponse.json({
    ...settings,
    is_open: Boolean(settings.is_open),
  });
}

export async function PUT(request) {
  const { errorResponse } = requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const { name, tagline, service_charge_rate, vat_rate, is_open } = body;
  const db = getDb();
  const current = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();

  db.prepare(`
    UPDATE restaurant_settings
    SET name = ?, tagline = ?, service_charge_rate = ?, vat_rate = ?, is_open = ?
    WHERE id = 1
  `).run(
    name ?? current.name,
    tagline ?? current.tagline,
    service_charge_rate !== undefined ? Number(service_charge_rate) : current.service_charge_rate,
    vat_rate !== undefined ? Number(vat_rate) : current.vat_rate,
    is_open !== undefined ? (is_open ? 1 : 0) : current.is_open
  );

  const updated = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get();
  return NextResponse.json({ ...updated, is_open: Boolean(updated.is_open) });
}
