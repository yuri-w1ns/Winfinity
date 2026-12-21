/*!
 * Liquid Glass — преломление фона по краю стекла, как у Apple.
 *
 * Поле преломления перенесено из шейдера liquid-glass-js
 * (https://github.com/dashersw/liquid-glass-js) — Copyright (c) 2025 Armagan
 * Amcalar, MIT. Permission is hereby granted, free of charge, to any person
 * obtaining a copy of that software to deal in it without restriction,
 * provided this notice travels with it; it is provided "as is", without
 * warranty of any kind. Keep this header on any copy or port.
 *
 * Идея и формулы — из скилла stormaref/LiquidGlassSkill (Angular-директива),
 * но рисуем иначе (см. ниже). React-обёртка — hooks/useLiquidGlass.js.
 */

// ── Как это работает: «запечённая» линза ──────────────────────────────
// Настоящее стекло у края ГНЁТ то, что за ним. В CSS этого нет.
//
// Первая версия делала изгиб «вживую»: SVG-фильтр в backdrop-filter. Красиво,
// но Chrome считает такой фильтр на процессоре и заново в КАЖДОМ кадре, где на
// экране хоть что-то поменялось (наведение, анимация, таймер). 20 карточек →
// 3–7 кадров в секунду при наведении мышки. Отсюда лаги.
//
// Но обои за окном стоят на месте. Значит, изгиб под карточкой можно посчитать
// ОДИН раз, как картинку, и показывать её как обычный фон:
//
// 1. Рисуем в <canvas> то, что видно за окном: обои, затемнение, размытие и
//    подкраску стеклянного слоя окна (всё как в CSS).
// 2. Для каждой карточки считаем карту сдвигов (refractionField): в середине
//    сдвига нет, у края — сильный сдвиг наружу.
// 3. Для пикселей кромки берём цвет обоев со сдвигом. Красный, зелёный и синий
//    берём с чуть разным сдвигом — получается радуга по краю, как в толстом стекле.
// 4. Середину оставляем прозрачной, кромку рисуем в <canvas> под содержимым карточки.
//
// Это обычная картинка: при наведении и анимациях её никто не пересчитывает.
// Пересчёт только когда стекло сдвинулось или поменялось то, что за ним: смена
// размера окна, темы или обоев. На листаемых карточках изгиба нет (там CSS):
// в замерах картинки внутри прокрутки всё равно тормозили после остановки.

/** Параметры поля (подобраны автором библиотеки). Середина не искажается (warp: false). */
export const GLASS_PRESET = {
  edgeIntensity: 0.015,
  rimIntensity: 0.028,
  baseIntensity: 0.05,
  edgeDistance: 0.5,
  rimDistance: 1.7,
  baseDistance: 0.2,
  cornerBoost: 0.06,
  rippleEffect: 0.26,
  warp: false,
  // Ширина кромки в px: насколько далеко от края видна линза. 0 — без маски.
  clearEdge: 0,
  // Радуга: R и B сдвигаются чуть сильнее и чуть слабее, чем G. 0 — без радуги.
  chroma: 0,
};

// Пресет для плашек, которые не листаются (табы, поиск): толстая линза по
// краю. Сдвиги в долях ширины окна браузера: на 1440px edgeIntensity 0.014 —
// это ~20px у самого края.
export const CARD_GLASS = {
  edgeDistance: 0.16,
  edgeIntensity: 0.014,
  rimDistance: 0.6,
  rimIntensity: 0.03,
  cornerBoost: 0.05,
  rippleEffect: 0.08,
  clearEdge: 9,
  chroma: 0.35,
};

// Пресет для края окна: линза шире и сильнее, окно большое.
export const WINDOW_GLASS = {
  edgeDistance: 0.07,
  edgeIntensity: 0.02,
  rimDistance: 0.35,
  rimIntensity: 0.03,
  cornerBoost: 0.04,
  rippleEffect: 0.05,
  clearEdge: 16,
  chroma: 0.4,
};

const SUPERSAMPLE = 2; // карта в 2× размере: кромка шириной 1–2 px не размазывается
const MAX_MAP_EDGE = 1400; // большие панели считаем грубее, середина у них всё равно ровная
const STYLE_ID = 'liquid';

const lenses = new Set(); // { el, cfg } — подключённые карточки
const fieldCache = new Map(); // одинаковые по размеру карточки делят одну карту сдвигов
let backdrop = null; // { key, w, h, data } — «что видно за окном», в пикселях
let globalsReady = false;
let scrollTimer;
let bakeTimer;
let bakeFrame = 0;
let bakeToken = 0;

/** Можно ли рисовать линзу: нужен canvas с ctx.filter (размытие обоев). */
export function isLiquidGlassSupported() {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return false;
  if (/jsdom/i.test(navigator.userAgent)) return false;
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return false;
    ctx.filter = 'blur(2px)';
    return ctx.filter === 'blur(2px)';
  } catch {
    return false;
  }
}

function isLowEnd() {
  const mem = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  const lessTransparency = window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches;
  return Boolean(lessTransparency || (mem && mem < 4) || (cores && cores < 4));
}

const html = () => document.documentElement;
const enabled = () => html().dataset.style === STYLE_ID
  && html().dataset.liquidQuality !== 'fast'
  && window.matchMedia('(min-width: 768px)').matches
  && !isLowEnd();

// Кромка рисуется в отдельный <canvas> внутри карточки (класс liquid-lens, см.
// index.css), а не в CSS-фон: картинка-фон из blob при прокрутке заставляла браузер
// заново раскодировать её, и кадры проседали. Canvas просто лежит готовым слоем.
const hideLens = (lens) => { if (lens.canvas) lens.canvas.style.visibility = 'hidden'; };
const dropLens = hideLens;

// ── Шаг 1: что видно за окном ────────────────────────────────────────
// Берём ту картинку обоев, что сейчас видна (AppBackground кладёт её в
// .app-backdrop, сначала размытую заглушку, потом чёткую).
function wallpaperUrl() {
  const layers = [...document.querySelectorAll('.app-backdrop [style*="background-image"]')];
  for (let i = layers.length - 1; i >= 0; i--) {
    const cs = getComputedStyle(layers[i]);
    if (cs.opacity !== '1') continue;
    const m = /url\("?(.*?)"?\)/.exec(cs.backgroundImage);
    if (m) return m[1];
  }
  return null;
}

const imageCache = new Map();
function loadImage(url) {
  if (!imageCache.has(url)) {
    imageCache.set(url, new Promise((resolve) => {
      const img = new Image();
      // Чужие картинки (свои обои из хранилища) просим с CORS, иначе canvas
      // их не отдаст. Не вышло — линзы просто не будет, останется CSS-стекло.
      if (new URL(url, location.href).origin !== location.origin) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    }));
  }
  return imageCache.get(url);
}

async function getBackdrop() {
  const url = wallpaperUrl();
  if (!url) return null;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dark = html().dataset.theme === 'dark';
  const key = [url, w, h, dark].join('|');
  if (backdrop?.key === key) return backdrop;
  const img = await loadImage(url);
  if (!img) return null;

  // Обои «cover», по центру — как bg-cover bg-center в AppBackground.
  const raw = document.createElement('canvas');
  raw.width = w;
  raw.height = h;
  // Все canvas здесь — в обычной памяти (willReadFrequently), не на видеокарте:
  // видеокарта нужна странице для прокрутки и анимаций, не будем её занимать.
  const r = raw.getContext('2d', { willReadFrequently: true });
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * scale;
  const ih = img.naturalHeight * scale;
  r.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  r.fillStyle = 'rgba(0,0,0,0.1)'; // .app-backdrop bg-black/10
  r.fillRect(0, 0, w, h);
  if (dark) { r.fillStyle = 'rgba(8,10,16,0.55)'; r.fillRect(0, 0, w, h); } // .theme-dim

  // Стеклянный слой окна: blur(7px) saturate(150%) и подкраска (см. .app-window-glass).
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const o = out.getContext('2d', { willReadFrequently: true });
  o.filter = 'blur(7px) saturate(150%)';
  o.drawImage(raw, 0, 0);
  o.filter = 'none';
  o.fillStyle = dark ? 'rgba(30,34,45,0.4)' : 'rgba(255,255,255,0.4)';
  o.fillRect(0, 0, w, h);
  let data;
  try {
    data = o.getImageData(0, 0, w, h).data;
  } catch {
    return null; // картинка без CORS — canvas «испорчен», линзы не будет
  }
  backdrop = { key, w, h, data };
  return backdrop;
}

// ── Шаги 2–4: кромка одной карточки ──────────────────────────────────
function fieldFor(w, h, radius, pageW, pageH, cfg) {
  const key = [w, h, radius, pageW, pageH, JSON.stringify(cfg)].join('|');
  let f = fieldCache.get(key);
  if (!f) {
    if (fieldCache.size > 40) fieldCache.clear();
    // Картинка ровно в пикселях экрана (на Retina — 2×): браузеру не придётся
    // масштабировать её при каждой перерисовке карточки.
    f = refractionField(w, h, radius, pageW, pageH, cfg, Math.min(2, window.devicePixelRatio || 1));
    fieldCache.set(key, f);
  }
  return f;
}

function bakeOne(lens, bd) {
  const { el, cfg } = lens;
  if (!el.isConnected) return;
  const w = el.clientWidth;
  const h = el.clientHeight;
  const rect = el.getBoundingClientRect();
  // Карточка за краем экрана: печь нечего, испечём, когда долистают.
  if (w < 4 || h < 4 || rect.bottom < 0 || rect.top > bd.h) { dropLens(lens); return; }
  const left = rect.left + el.clientLeft;
  const top = rect.top + el.clientTop;
  const radius = Math.min(resolveRadius(getComputedStyle(el).borderTopLeftRadius, w, h), Math.min(w, h) / 2);
  const f = fieldFor(w, h, radius, bd.w, bd.h, cfg);
  const ss = f.width / w;
  const c = cfg.chroma;
  if (!lens.canvas || !lens.canvas.isConnected) {
    lens.canvas = document.createElement('canvas');
    lens.canvas.className = 'liquid-lens';
    lens.canvas.setAttribute('aria-hidden', 'true');
    el.prepend(lens.canvas);
    el.classList.add('has-lens');
  }
  const canvas = lens.canvas;
  if (canvas.width !== f.width) canvas.width = f.width;
  if (canvas.height !== f.height) canvas.height = f.height;
  // willReadFrequently: canvas в обычной памяти, а не на видеокарте.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(f.width, f.height);
  const out = img.data;
  const src = bd.data;
  const sample = (x, y, ch) => {
    const xi = Math.min(bd.w - 1, Math.max(0, x | 0));
    const yi = Math.min(bd.h - 1, Math.max(0, y | 0));
    return src[(yi * bd.w + xi) * 4 + ch];
  };
  for (let py = 0; py < f.height; py++) {
    for (let px = 0; px < f.width; px++) {
      const i = py * f.width + px;
      const a = f.clear[i];
      if (a < 0.02) continue; // середина прозрачная — там виден настоящий фон
      const x = left + (px + 0.5) / ss;
      const y = top + (py + 0.5) / ss;
      const dx = f.dx[i];
      const dy = f.dy[i];
      const o = i * 4;
      out[o] = sample(x + dx * (1 + c), y + dy * (1 + c), 0);
      out[o + 1] = sample(x + dx, y + dy, 1);
      out[o + 2] = sample(x + dx * (1 - c), y + dy * (1 - c), 2);
      out[o + 3] = Math.round(255 * Math.min(1, a * 1.15));
    }
  }
  ctx.putImageData(img, 0, 0);
  canvas.style.visibility = 'visible';
}

// Печём по несколько штук за кадр, чтобы не было рывка.
async function bakeAll(only) {
  const token = ++bakeToken;
  cancelAnimationFrame(bakeFrame);
  const targets = only ? [...only] : [...lenses];
  if (!enabled()) { targets.forEach(dropLens); return; }
  const bd = await getBackdrop();
  if (token !== bakeToken) return;
  if (!bd) { targets.forEach(dropLens); return; }
  const step = () => {
    if (token !== bakeToken) return;
    const t0 = performance.now();
    while (targets.length && performance.now() - t0 < 8) {
      const lens = targets.shift();
      if (lenses.has(lens)) bakeOne(lens, bd);
    }
    if (targets.length) bakeFrame = requestAnimationFrame(step);
  };
  bakeFrame = requestAnimationFrame(step);
}

function scheduleBake(delay = 120) {
  clearTimeout(bakeTimer);
  bakeTimer = setTimeout(bakeAll, delay);
}

// Если стекло лежит внутри того, что листают, его кромка «прилипла» бы к месту
// и ехала вместе с ним. Поэтому на время прокрутки такие кромки прячем, а через
// 150 мс после остановки печём на новом месте. Окно, табы и поиск не двигаются,
// их не трогаем.
const scrolled = new Set();
function onAnyScroll(e) {
  const target = e.target === document ? document.documentElement : e.target;
  if (!(target instanceof Node)) return;
  lenses.forEach((lens) => {
    if (target.contains(lens.el) && !scrolled.has(lens)) {
      scrolled.add(lens);
      dropLens(lens);
    }
  });
  if (!scrolled.size) return;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    const batch = new Set(scrolled);
    scrolled.clear();
    bakeAll(batch);
  }, 150);
}

function setupGlobals() {
  if (globalsReady) return;
  globalsReady = true;
  // Сменили стиль, качество или тему — перепекаем (или снимаем) всё сразу.
  new MutationObserver(() => scheduleBake(0)).observe(html(), {
    attributes: true, attributeFilter: ['data-style', 'data-liquid-quality', 'data-theme'],
  });
  // Обои поменялись или чёткая картинка проявилась поверх заглушки.
  const bg = document.querySelector('.app-backdrop');
  if (bg) new MutationObserver(() => scheduleBake(600)).observe(bg, { attributes: true, childList: true, subtree: true });
  document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
  window.addEventListener('resize', () => scheduleBake(200), { passive: true });
}

/**
 * Подключает линзу к элементу. Возвращает функцию отключения.
 * Кромка рисуется в <canvas class="liquid-lens"> внутри карточки (CSS — в index.css).
 */
export function attachLiquidGlass(el, config = {}) {
  if (!el || !isLiquidGlassSupported()) return () => {};
  setupGlobals();
  const lens = { el, cfg: { ...GLASS_PRESET, ...config } };
  lenses.add(lens);
  // Карточка поменяла размер (или список перестроился) — кромку надо перепечь.
  const ro = new ResizeObserver(() => scheduleBake());
  ro.observe(el);
  // 350 мс: даём карточке доиграть анимацию появления, иначе испечём кромку
  // по ещё не доехавшей позиции.
  scheduleBake(350);
  return () => {
    lenses.delete(lens);
    ro.disconnect();
    lens.canvas?.remove();
    el.classList.remove('has-lens');
    scheduleBake();
  };
}

export function refractionField(w, h, radius, pageW, pageH, cfg = GLASS_PRESET, scale) {
  const ss = scale ?? Math.max(0.25, Math.min(SUPERSAMPLE, MAX_MAP_EDGE / Math.max(w, h)));
  const bw = Math.max(1, Math.round(w * ss));
  const bh = Math.max(1, Math.round(h * ss));
  const r = radius * ss;
  const minDim = Math.min(w, h);
  const dx = new Float32Array(bw * bh);
  const dy = new Float32Array(bw * bh);
  const clear = new Float32Array(bw * bh); // 1 у самого края → 0 внутри
  let maxAbs = 0;

  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const cx = (px + 0.5) / bw;
      const cy = (py + 0.5) / bh;

      // Расстояние от пикселя до края скруглённого прямоугольника, в CSS px.
      const tx = Math.abs(px + 0.5 - bw / 2) - (bw / 2 - r);
      const ty = Math.abs(py + 0.5 - bh / 2) - (bh / 2 - r);
      const outside = Math.hypot(Math.max(tx, 0), Math.max(ty, 0));
      const inside = Math.min(Math.max(tx, ty), 0);
      const distPx = Math.max(-(outside + inside - r), 0) / ss;

      // Чем ближе к краю, тем сильнее сдвиг (экспоненциально затухает внутрь).
      const edgeFall = Math.exp(-distPx * cfg.edgeDistance);
      const rimFall = Math.exp(-distPx * cfg.rimDistance);
      const baseFall = 1 - Math.exp(-distPx * cfg.baseDistance);
      const baseComponent = cfg.warp ? baseFall * cfg.baseIntensity : 0;
      const total = baseComponent + edgeFall * cfg.edgeIntensity + rimFall * cfg.rimIntensity;

      // Направление сдвига — от центра к краю.
      let nx = cx - 0.5;
      let ny = cy - 0.5;
      const len = Math.hypot(nx, ny);
      if (len > 0) { nx /= len; ny /= len; }

      const cornerNorm = Math.max(Math.min(cx, 1 - cx), Math.min(cy, 1 - cy)) * minDim;
      const corner = Math.exp(-cornerNorm * 0.3) * cfg.cornerBoost;
      const ripple = Math.sin((distPx / minDim) * 25) * cfg.rippleEffect * rimFall;

      const fx = (nx * (total + corner) - ny * ripple) * pageW;
      const fy = (ny * (total + corner) + nx * ripple) * pageH;

      const i = py * bw + px;
      dx[i] = fx;
      dy[i] = fy;
      clear[i] = cfg.clearEdge > 0 ? Math.exp(-distPx / cfg.clearEdge) : 0;
      maxAbs = Math.max(maxAbs, Math.abs(fx), Math.abs(fy));
    }
  }
  return { width: bw, height: bh, dx, dy, clear, scale: Math.max(maxAbs * 2, 1e-4) };
}

/** border-radius из getComputedStyle (px или %) → CSS px. */
export function resolveRadius(computed, w, h) {
  const value = parseFloat(computed) || 0;
  return String(computed).trim().endsWith('%') ? (value / 100) * Math.min(w, h) : value;
}

