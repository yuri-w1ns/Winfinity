// tailwind.config.js
import defaultColors from 'tailwindcss/colors';

// ── Темы ─────────────────────────────────────────────────────────────
// Серые, белый и пастельные оттенки цветов задаём через CSS-переменные.
// В светлой теме там обычные цвета Tailwind, в тёмной (html[data-theme="dark"])
// — тёмные поверхности и светлый текст. Так тёмная тема работает во всём
// приложении без приставки dark: у каждого класса.

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const triplet = (rgb) => rgb.map(Math.round).join(' ');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const SURFACE = [30, 34, 45]; // «белый» в тёмной теме: карточки и панели
const BASE = [20, 23, 31]; // от него считаем цветные подложки

// Серая шкала тёмной темы: 50 — самый тёмный фон, 900 — почти белый текст.
const DARK_GRAY = {
  50: [36, 40, 52], 100: [42, 47, 60], 200: [55, 61, 77], 300: [78, 85, 103], 400: [120, 127, 145],
  500: [150, 157, 172], 600: [180, 186, 198], 700: [205, 209, 218], 800: [226, 229, 235],
  900: [242, 243, 246], 950: [250, 250, 252],
};
const GRAY_SHADES = Object.keys(DARK_GRAY).map(Number);

// Цветные семейства: пастельные подложки темнеют, тёмный текст светлеет.
const TINT_FAMILIES = ['purple', 'indigo', 'red', 'rose', 'pink', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue'];
const TINT_SHADES = [50, 100, 200, 300, 600, 700, 800, 900, 950];
const darkTint = (family, shade) => {
  const c = (s) => hexToRgb(defaultColors[family][s]);
  const t = { 50: 0.16, 100: 0.24, 200: 0.34, 300: 0.48 }[shade];
  if (t) return mix(BASE, c(500), t);
  return c({ 600: 300, 700: 300, 800: 200, 900: 100, 950: 50 }[shade]);
};

const varColor = (name) => `rgb(var(--${name}) / <alpha-value>)`;

const themeColors = {
  white: varColor('white'),
  gray: Object.fromEntries(GRAY_SHADES.map((s) => [s, varColor(`gray-${s}`)])),
  ...Object.fromEntries(TINT_FAMILIES.map((f) => [f, {
    ...defaultColors[f],
    ...Object.fromEntries(TINT_SHADES.map((s) => [s, varColor(`${f}-${s}`)])),
  }])),
  // Цвет акцента. Значения — в index.css, акцент меняется в настройках.
  brand: Object.fromEntries(
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((n) => [n, varColor(`brand-${n}`)]),
  ),
};

function themeVars({ addBase }) {
  const light = { '--white': '255 255 255' };
  const dark = { '--white': triplet(SURFACE) };
  GRAY_SHADES.forEach((s) => {
    light[`--gray-${s}`] = triplet(hexToRgb(defaultColors.gray[s]));
    dark[`--gray-${s}`] = triplet(DARK_GRAY[s]);
  });
  TINT_FAMILIES.forEach((f) => TINT_SHADES.forEach((s) => {
    light[`--${f}-${s}`] = triplet(hexToRgb(defaultColors[f][s]));
    dark[`--${f}-${s}`] = triplet(darkTint(f, s));
  }));
  addBase({ ':root': light, ':root[data-theme="dark"]': dark });

  // Сплошные кнопки (bg-*-600/700 с белым текстом) в тёмной теме НЕ светлеют.
  // Общая подмена превращала 600 в пастельный 300, и белый текст на hover:bg-emerald-600
  // давал контраст 1.6:1. Для текста (text-*-600) подмена остаётся — там она нужна.
  const solid = {};
  TINT_FAMILIES.forEach((f) => [600, 700].forEach((shade) => {
    const color = `rgb(${triplet(hexToRgb(defaultColors[f][shade]))})`;
    solid[`:root[data-theme="dark"] .bg-${f}-${shade}`] = { backgroundColor: color };
    solid[`:root[data-theme="dark"] .hover\\:bg-${f}-${shade}:hover`] = { backgroundColor: color };
  }));
  addBase(solid);
}

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: themeColors,
    },
  },
  plugins: [
    themeVars,
    // mouse: — только там, где есть мышь. На телефонах и iPad наведения нет,
    // поэтому кнопки «по наведению» там должны быть видны всегда:
    // opacity-100 mouse:opacity-0 mouse:group-hover:opacity-100
    ({ addVariant }) => addVariant('mouse', '@media (hover: hover) and (pointer: fine)'),
  ],
}
