// Оформление, которое хранится в этом браузере: цвет акцента и тема.
// Атрибуты ставим на <html> до первого рендера, чтобы не было вспышки.
const ACCENT_KEY = 'winfinity_accent';
const THEME_KEY = 'winfinity_theme';
const STYLE_KEY = 'winfinity_style';

export const ACCENTS = [
  { id: 'teal', label: 'Бирюза', swatch: '#0abab5' },
  { id: 'violet', label: 'Фиолетовый', swatch: '#5135c9' },
];
export const THEMES = [
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
  { id: 'system', label: 'Как в системе' },
];

// Стиль всего приложения: стекло на картинке, неоморфизм на ровном фоне
// или жидкое стекло (края карточек гнут фон, см. lib/liquidGlass.js).
export const STYLES = [
  { id: 'glass', label: 'Стекло' },
  { id: 'neu', label: 'Неоморфизм' },
  { id: 'liquid', label: 'Жидкое стекло' },
];

const safeGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* приватный режим */ } };
const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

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

export function getTheme() {
  const saved = safeGet(THEME_KEY);
  // Не выбирал тему сам — следуем за системой (тёмная на компьютере — тёмная и здесь).
  return THEMES.some((t) => t.id === saved) ? saved : 'system';
}

// «Как в системе» превращаем в настоящую тему по настройке телефона или компьютера.
export const resolveTheme = (theme, systemDark = darkQuery()?.matches ?? false) =>
  theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

export function applyTheme(theme = getTheme()) {
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  // Цвет строки состояния браузера на телефоне.
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', resolved === 'dark' ? '#14171f' : '#f3f4f6');
}

export function setTheme(theme) {
  safeSet(THEME_KEY, theme);
  applyTheme(theme);
}

export function getStyle() {
  const saved = safeGet(STYLE_KEY);
  return STYLES.some((s) => s.id === saved) ? saved : 'glass';
}

export function applyStyle(style = getStyle()) {
  document.documentElement.dataset.style = style;
}

export function setStyle(style) {
  safeSet(STYLE_KEY, style);
  applyStyle(style);
}

// Один раз при старте: применяем всё и следим, не сменилась ли тема системы.
export function initAppearance() {
  applyAccent();
  applyStyle();
  applyTheme();
  darkQuery()?.addEventListener?.('change', () => {
    if (getTheme() === 'system') applyTheme('system');
  });
}
