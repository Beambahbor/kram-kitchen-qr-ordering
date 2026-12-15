import { revalidatePath } from 'next/cache';
import { jsonNoStore, jsonCached, apiError } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const includeUnavailable = searchParams.get('includeUnavailable');
    const data = await getStore().getMenu({
      category,
      search,
      includeUnavailable,
    });
    if (!category && !search && !includeUnavailable) {
      return jsonCached(data, { maxAge: 15, swr: 60 });
    }
    return jsonNoStore(data);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[GET /api/menu]', err);
    return apiError('ไม่สามารถโหลดเมนูอาหารได้', 500);
  }
}

export async function POST(request) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const created = await getStore().createMenuItem(body);
    revalidatePath('/');
    revalidatePath('/menu');
    return jsonNoStore(created, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/menu]', err);
    return apiError('ไม่สามารถเพิ่มเมนูอาหารได้', 500);
  }
}
