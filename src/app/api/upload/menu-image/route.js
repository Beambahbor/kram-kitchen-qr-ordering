import { apiError, jsonNoStore } from '@/lib/http';
import { requireStaff } from '@/lib/staffAuth';
import { StoreError } from '@/lib/store';
import { uploadMenuImage } from '@/lib/supabase/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const { errorResponse } = await requireStaff(request, ['owner']);
  if (errorResponse) return errorResponse;

  try {
    let formData;
    try {
      formData = await request.formData();
    } catch {
      return apiError('รูปแบบคำขออัปโหลดรูปภาพไม่ถูกต้อง (ต้องเป็น multipart/form-data)', 400);
    }
    const file = formData.get('file');
    const result = await uploadMenuImage(file);
    return jsonNoStore(result, { status: 201 });
  } catch (err) {
    if (err instanceof StoreError) return apiError(err.message, err.status);
    console.error('[POST /api/upload/menu-image]', err);
    return apiError('ไม่สามารถอัปโหลดรูปเมนูได้', 500);
  }
}
