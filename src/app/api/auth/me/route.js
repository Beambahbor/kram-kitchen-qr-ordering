import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/staffAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { staff, errorResponse } = requireStaff(request);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ staff });
}
