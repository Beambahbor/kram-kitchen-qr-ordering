import { revalidatePath } from 'next/cache';
import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(request, context) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readJsonObject(request);
    const updated = await getStore().updateMenuItem(Number(id), body);
    revalidatePath('/');
    revalidatePath('/menu');
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PUT /api/menu/[id]]', err);
    return apiError('ไม่สามารถแก้ไขเมนูได้', 500);
  }
}

export async function DELETE(request, context) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const result = await getStore().deleteMenuItem(Number(id));
    revalidatePath('/');
    revalidatePath('/menu');
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[DELETE /api/menu/[id]]', err);
    return apiError('ไม่สามารถลบเมนูได้', 500);
  }
}
