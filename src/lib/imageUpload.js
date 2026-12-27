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
  let path;
  // Битая ссылка (одинокий «%») не должна ронять удаление старой картинки.
  try { path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]); } catch { return null; }
  return path.startsWith(`${userId}/`) ? path : null;
}

// Наибольшая сторона картинки после сжатия: аватарка видна максимум 128px
// (×2 на ретине и с запасом), фон — во весь экран.
export const MAX_SIDE = { avatar: 512, background: 1920 };

// Уменьшает фото с телефона (часто 4000px и 5+ МБ) до разумного размера и
// перекодирует в WebP. GIF не трогаем (анимация пропала бы). Если браузер не
// умеет или результат вышел не меньше — возвращаем исходный файл.
export async function shrinkImage(file, kind) {
  const maxSide = MAX_SIDE[kind];
  if (!maxSide || !file || file.type === 'image/gif') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    // Уже маленькая и лёгкая — перекодировать незачем.
    if (scale === 1 && file.size <= 300 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    // Safari старых версий вместо WebP отдаёт PNG — такой «сжатый» файл бывает тяжелее.
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    return new File([blob], 'image.webp', { type: 'image/webp' });
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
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
