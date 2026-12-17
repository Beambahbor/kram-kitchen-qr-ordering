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

function detectImageTypeFromBytes(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // AVIF: ISO BMFF ftyp box with avif/avis major brand (never generic mif1 which includes HEIC)
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') {
      return { mime: 'image/avif', ext: 'avif' };
    }
    if (brand === 'mif1' && buffer.length >= 24) {
      const boxEnd = Math.min(buffer.length, buffer.readUInt32BE(0) || 32);
      const compat = buffer.subarray(16, boxEnd).toString('ascii');
      if (compat.includes('avif') || compat.includes('avis')) {
        return { mime: 'image/avif', ext: 'avif' };
      }
    }
  }
  return null;
}

export function getMenuImageBucket() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'sailom-menu-images';
}

export async function uploadMenuImage(file) {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new StoreError('กรุณาเลือกไฟล์รูปภาพก่อนอัปโหลด', 400);
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new StoreError('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB', 400);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new StoreError('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB', 400);
  }

  const detected = detectImageTypeFromBytes(buffer);
  if (!detected || !ALLOWED_MIME_TYPES.has(detected.mime)) {
    throw new StoreError('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ AVIF ที่ถูกต้องเท่านั้น', 400);
  }

  const supabase = getSupabaseAdminClient();
  const bucket = getMenuImageBucket();
  const filePath = `menu/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, buffer, {
    contentType: detected.mime,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    console.error('[uploadMenuImage]', error);
    throw new StoreError('อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 500);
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
