import { revalidatePath } from 'next/cache';
import { jsonNoStore, apiError, readJsonObject } from '@/lib/http';
import { getStore, StoreError } from '@/lib/store';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  const { errorResponse } = await requireStaff(request, ['owner', 'staff', 'kitchen']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await readJsonObject(request);
    const updated = await getStore().toggleMenuAvailability(Number(id), body.is_available);
    revalidatePath('/');
    revalidatePath('/menu');
    return jsonNoStore(updated);
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[PATCH /api/menu/[id]/availability]', err);
    return apiError('ไม่สามารถเปลี่ยนสถานะเมนูได้', 500);
  }
}
