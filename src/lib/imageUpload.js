import { supabase } from './supabaseClient';

// ============================================================
//  Аватар и фон — файлами в Supabase Storage (бакет avatars).
//  В профиле хранится только короткая ссылка, а не картинка целиком:
//  профиль грузится при каждом входе, и мегабайтная строка его тормозила.
//  Каждый пишет только в свою папку avatars/<user_id>/ (правила в schema.sql).
// ============================================================

const BUCKET = 'avatars';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Только обычные картинки. SVG нельзя: это документ со скриптами, а бакет публичный.
// Тот же список задан у бакета в schema.sql (allowed_mime_types).
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
export const IMAGE_ACCEPT = Object.keys(IMAGE_TYPES).join(',');
export const isAllowedImage = (file) => Boolean(file && IMAGE_TYPES[file.type]);

// Путь файла внутри бакета по его публичной ссылке; null — если ссылка не наша.
export function ownStoragePath(url, userId) {
  if (typeof url !== 'string') return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
  return path.startsWith(`${userId}/`) ? path : null;
}

// Загружает картинку и возвращает публичную ссылку. Ошибку бросает наружу.
export async function uploadImage(file, userId, kind) {
  if (!isAllowedImage(file)) throw new Error('unsupported image type');
  // Расширение берём из типа файла, а не из имени: имя пользователь может назвать как угодно.
  const ext = IMAGE_TYPES[file.type];
  const path = `${userId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000', // имя файла каждый раз новое, так что кешировать можно надолго
  });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Удаляет прошлую картинку пользователя, чтобы не копить мусор. Ошибки не важны.
export async function removeOwnImage(url, userId) {
  const path = ownStoragePath(url, userId);
  if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
}
