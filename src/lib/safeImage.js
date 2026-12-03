// Какие картинки чужих людей (аватарки друзей, соседей по лиге) можно показывать.
// Ссылка на чужой сервер выдала бы ему IP-адреса всех, кто видит аватарку.
// База такие ссылки уже не принимает, но старые строки и чужие проекты Supabase
// отсекаем ещё и здесь: готовые /icon/…, data:/blob: и Storage СВОЕГО проекта.
const ownStorage = (() => {
  try {
    const url = new URL(import.meta.env.VITE_SUPABASE_URL || '');
    return url.protocol === 'https:' ? `${url.origin}/storage/v1/object/public/` : null;
  } catch {
    return null;
  }
})();

export function safeImageSrc(src, storagePrefix = ownStorage) {
  if (typeof src !== 'string' || !src) return null;
  if (/^\/(?![/\\])/.test(src)) return src;
  if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(src) || src.startsWith('blob:')) return src;
  if (storagePrefix && src.startsWith(storagePrefix)) return src;
  return null;
}
