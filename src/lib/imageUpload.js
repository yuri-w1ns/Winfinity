import { supabase } from './supabaseClient';

// ============================================================
//  Аватар и фон — файлами в Supabase Storage (бакет avatars).
//  В профиле хранится только короткая ссылка, а не картинка целиком:
//  профиль грузится при каждом входе, и мегабайтная строка его тормозила.
//  Каждый пишет только в свою папку avatars/<user_id>/ (правила в schema.sql).
// ============================================================

const BUCKET = 'avatars';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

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
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'png';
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
