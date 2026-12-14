import crypto from 'node:crypto';
import { StoreError } from '../storeHelpers.js';
import { getSupabaseAdminClient } from './server.js';

const ALLOWED_MIME_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function getMenuImageBucket() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'sailom-menu-images';
}

export async function uploadMenuImage(file) {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new StoreError('กรุณาเลือกไฟล์รูปภาพก่อนอัปโหลด', 400);
  }

  const ext = ALLOWED_MIME_TYPES.get(file.type);
  if (!ext) {
    throw new StoreError('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ AVIF เท่านั้น', 400);
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new StoreError('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB', 400);
  }

  const supabase = getSupabaseAdminClient();
  const bucket = getMenuImageBucket();
  const filePath = `menu/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const { error } = await supabase.storage.from(bucket).upload(filePath, buffer, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    throw new StoreError(`อัปโหลดรูปภาพไม่สำเร็จ: ${error.message}`, 500);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return {
    url: data.publicUrl,
    path: filePath,
    bucket,
  };
}

export async function deleteMenuImage(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return { deleted: false };
  const bucket = getMenuImageBucket();
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return { deleted: false };

  const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  if (!filePath) return { deleted: false };

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.storage.from(bucket).remove([filePath]);
  if (error) {
    throw new StoreError(`ลบรูปภาพไม่สำเร็จ: ${error.message}`, 500);
  }
  return { deleted: true, path: filePath };
}
