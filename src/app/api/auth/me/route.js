import { jsonNoStore } from '@/lib/http';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { staff, errorResponse } = await requireStaff(request);
  if (errorResponse) return errorResponse;
  return jsonNoStore({ staff });
}
