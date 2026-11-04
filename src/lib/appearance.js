// Оформление, которое хранится в этом браузере: цвет акцента.
// Ставим атрибут на <html> до первого рендера, чтобы не было вспышки чужого цвета.
const ACCENT_KEY = 'winfinity_accent';
export const ACCENTS = [
  { id: 'teal', label: 'Бирюза', swatch: '#0abab5' },
  { id: 'violet', label: 'Фиолетовый', swatch: '#5135c9' },
];

const safeGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* приватный режим */ } };

export function getAccent() {
  const saved = safeGet(ACCENT_KEY);
  return ACCENTS.some((a) => a.id === saved) ? saved : 'teal';
}

export function applyAccent(accent = getAccent()) {
  document.documentElement.dataset.accent = accent;
}

export function setAccent(accent) {
  safeSet(ACCENT_KEY, accent);
  applyAccent(accent);
}
