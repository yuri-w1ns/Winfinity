// Безопасное чтение/запись JSON в localStorage.
// Используется гостевым режимом и как кеш. Ошибки (приватный режим,
// переполнение, битый JSON) не роняют приложение.
export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Не удалось сохранить ${key} в localStorage:`, err);
  }
}

// Ключи гостевого режима. Гость хранит всё только в этом браузере.
export const GUEST_KEYS = {
  items: 'winfinity_guest_items',
  folders: 'winfinity_guest_folders',
  profile: 'winfinity_guest_profile',
  completions: 'winfinity_guest_completions',
  moods: 'winfinity_guest_moods',
  events: 'winfinity_guest_events',
  notes: 'winfinity_guest_notes',
  achievements: 'winfinity_guest_achievements',
};
