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
 * Порт сделан по скиллу stormaref/LiquidGlassSkill (Angular-директива),
 * переписан без фреймворка: React-обёртка — hooks/useLiquidGlass.js.
 */

// ── Как это работает ──────────────────────────────────────────────────
// Обычное «стекло» в CSS — это backdrop-filter: blur(). Фон под панелью
// размыт, но края плоские. Настоящее стекло у края ГНЁТ то, что за ним.
//
// В CSS нет «преломления», зато в SVG есть feDisplacementMap: он сдвигает
// каждый пиксель картинки на расстояние, записанное в другой картинке
// (карте смещений). Красный канал — сдвиг по X, зелёный — по Y, 128 = на месте.
//
// 1. Рисуем карту смещений в <canvas>: в середине панели сдвига нет,
//    у края — сильный сдвиг наружу. Это и есть «линза» по краю.
// 2. Собираем SVG-фильтр: размытие → сдвиг по карте → насыщенность.
// 3. Вешаем его на элемент: backdrop-filter: url(#id). Фильтр получает
//    живой фон под панелью, поэтому прокрутка и смена обоев работают сами.
//
// Работает только в Chromium (Chrome, Edge, Яндекс, Opera). Safari и Firefox
// понимают строку, но ничего не рисуют, а @supports врёт, что всё ок.
// Поэтому проверяем движок, а в остальных браузерах остаётся обычный
// backdrop-blur из классов Tailwind — панель просто матовая, как раньше.

/** Подобрано автором библиотеки на её демо; середина панели не искажается (warp: false). */
export const GLASS_PRESET = {
  edgeIntensity: 0.015,
  rimIntensity: 0.028,
  baseIntensity: 0.05,
  edgeDistance: 0.5,
  rimDistance: 1.7,
  baseDistance: 0.2,
  cornerBoost: 0.06,
  rippleEffect: 0.26,
  blurRadius: 2,
  warp: false,
  // Наши добавки к скиллу: сила матовости в px (как у blur(Npx)) и насыщенность.
  // blurPx перекрывает blurRadius — нашему окну нужен плотный мат, чтобы текст читался.
  blurPx: null,
  saturate: 1,
  // Ширина «прозрачной кромки» в px: у самого края стекло почти не матовое,
  // и видно, как оно гнёт фон. 0 — мат одинаковый по всей панели, как в скилле.
  clearEdge: 0,
  // Радуга по краю (хроматическая аберрация): каналы R и B сдвигаются чуть сильнее
  // и чуть слабее, чем G, и цвет у кромки расслаивается, как в толстом стекле.
  // 0 — без радуги. 0.3 — заметно, но текст рядом не «плывёт».
  chroma: 0,
};

// Пресет для карточек и плашек (задачи, квесты, табы, поиск): толстая линза по
// краю, почти без мата в середине и с радугой. Сдвиги здесь в долях ширины окна
// браузера, поэтому на 1440px edgeIntensity 0.014 — это ~20px у самого края.
export const CARD_GLASS = {
  blurPx: 1.5,
  saturate: 1.5,
  chroma: 0.35,
  edgeDistance: 0.16,
  edgeIntensity: 0.014,
  rimDistance: 0.6,
  rimIntensity: 0.03,
  cornerBoost: 0.05,
  rippleEffect: 0.08,
};

const SUPERSAMPLE = 2; // карта в 2× размере: кромка шириной 1–2 px не размазывается
const MAX_MAP_EDGE = 1400; // большие панели считаем грубее, середина у них всё равно ровная
const BLUR_STD_PER_RADIUS = 0.35;
const SVG_NS = 'http://www.w3.org/2000/svg';

const filters = new Map(); // key → { id, node, refs }: одинаковые панели делят один фильтр
let defs = null;
let nextId = 0;

/** Chromium ли это. Только там backdrop-filter умеет ссылаться на SVG-фильтр. */
export function isLiquidGlassSupported() {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return false;
  const brands = navigator.userAgentData?.brands;
  if (brands) return brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/i.test(b.brand));
  return /Chrome\//.test(navigator.userAgent);
}

const blurStd = (cfg) => (cfg.blurPx ?? cfg.blurRadius * BLUR_STD_PER_RADIUS);

// ── Почему было медленно и что с этим делаем ────────────────────────────
// SVG-фильтр в backdrop-filter Chrome пересчитывает на процессоре, а не на
// видеокарте, и делает это заново в каждом кадре, где под элементом что-то
// поменялось. При прокрутке списка меняется всё: 20 карточек × (размытие +
// 3 сдвига для радуги) каждый кадр. Отсюда 3 кадра в секунду вместо 37.
//
// 1. Включаемся только в теме «Жидкое стекло» и только при качестве «Максимум»
//    (html[data-liquid-quality='max']), и только на табах и поиске.
//    По умолчанию («Быстро») SVG нет вообще: стекло нарисовано чистым CSS.
// 2. Пока что-то прокручивается, все стеклянные панели рисуются обычным
//    дешёвым blur (его считает видеокарта), а через 150 мс после остановки
//    преломление возвращается. Глаз этого почти не замечает.
// 3. На телефоне, слабом железе и при «уменьшить прозрачность» в системе
//    SVG не включаем вообще: остаётся CSS-версия стекла (блик и мат).
const STYLE_ID = 'liquid';
const SCROLL_FALLBACK = 'blur(10px) saturate(150%)';
const instances = new Set();
let globalsReady = false;
let scrollTimer;
const pausedNow = new Set();

function isLowEnd() {
  const mem = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  const lessTransparency = window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches;
  return Boolean(lessTransparency || (mem && mem < 4) || (cores && cores < 4));
}

function onAnyScroll() {
  // Паузим ВСЕ панели, не только те, что внутри прокрутки: замер показал, что
  // Chrome пересчитывает SVG-фильтр в каждом кадре, где хоть что-то на экране
  // поменялось, даже если под самой панелью всё стоит на месте.
  instances.forEach((inst) => {
    if (!pausedNow.has(inst)) {
      pausedNow.add(inst);
      inst.pause();
    }
  });
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    pausedNow.forEach((inst) => inst.resume());
    pausedNow.clear();
  }, 150);
}

function setupGlobals() {
  if (globalsReady) return;
  globalsReady = true;
  // Сменили тему в настройках — включаем или снимаем стекло у всех сразу.
  new MutationObserver(() => instances.forEach((inst) => inst.schedule()))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-style', 'data-liquid-quality'] });
  // capture: события прокрутки не всплывают, а так ловим прокрутку любого блока.
  document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
}

/**
 * Подключает стекло к элементу. Возвращает функцию отключения.
 * media — CSS media query: вне его эффект снимается (по умолчанию только компьютер).
 */
export function attachLiquidGlass(el, config = {}, { media = '(min-width: 768px)' } = {}) {
  if (!el || !isLiquidGlassSupported()) return () => {};
  setupGlobals();
  const cfg = { ...GLASS_PRESET, ...config };
  const mq = media ? window.matchMedia(media) : null;
  const lowEnd = isLowEnd();
  let currentKey = null;
  let frame = 0;
  let debounce;
  let paused = false;

  // У некоторых панелей свой blur прямо в style (поиск, пустой экран). Запоминаем
  // его и возвращаем, когда стекло снимается, чтобы в других темах всё было как раньше.
  const own = el.style.getPropertyValue('backdrop-filter');
  const ownWebkit = el.style.getPropertyValue('-webkit-backdrop-filter');
  const clearInline = () => {
    if (own) el.style.setProperty('backdrop-filter', own); else el.style.removeProperty('backdrop-filter');
    if (ownWebkit) el.style.setProperty('-webkit-backdrop-filter', ownWebkit); else el.style.removeProperty('-webkit-backdrop-filter');
  };
  const setFilter = (value) => {
    el.style.setProperty('backdrop-filter', value);
    el.style.setProperty('-webkit-backdrop-filter', value);
  };

  const release = () => {
    if (!currentKey) return;
    const entry = filters.get(currentKey);
    currentKey = null;
    if (entry && --entry.refs <= 0) {
      filters.delete(entry.key);
      entry.node.remove();
    }
  };

  const html = document.documentElement;
  const enabled = () => html.dataset.style === STYLE_ID && html.dataset.liquidQuality === 'max' && !lowEnd && (!mq || mq.matches);

  const rebuild = () => {
    if (!enabled()) {
      release();
      clearInline();
      return;
    }
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (w < 2 || h < 2) return;
    const radius = Math.min(resolveRadius(getComputedStyle(el).borderTopLeftRadius, w, h), Math.min(w, h) / 2);
    // Шейдер сдвигает в долях «снимка страницы»; живой аналог снимка — окно браузера.
    const pageW = window.innerWidth;
    const pageH = window.innerHeight;
    const key = [w, h, radius, pageW, pageH, JSON.stringify(cfg)].join('|');
    if (key === currentKey) return;
    release();
    const entry = acquireFilter(key, w, h, radius, pageW, pageH, cfg);
    currentKey = key;
    if (!paused) setFilter(`url(#${entry.id})`);
  };

  // Пачку изменений размера сводим в одну пересборку за кадр.
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(rebuild);
  };
  // Размер окна браузера меняет силу сдвига у всех панелей сразу: ждём, пока тянуть перестанут.
  const onWindowResize = () => {
    clearTimeout(debounce);
    debounce = setTimeout(schedule, 180);
  };

  const inst = {
    el,
    schedule,
    pause() {
      paused = true;
      if (currentKey) setFilter(SCROLL_FALLBACK);
    },
    resume() {
      paused = false;
      const entry = currentKey && filters.get(currentKey);
      if (entry) setFilter(`url(#${entry.id})`);
    },
  };
  instances.add(inst);

  const ro = new ResizeObserver(schedule);
  ro.observe(el);
  window.addEventListener('resize', onWindowResize, { passive: true });
  mq?.addEventListener?.('change', schedule);
  schedule();

  return () => {
    instances.delete(inst);
    pausedNow.delete(inst);
    ro.disconnect();
    window.removeEventListener('resize', onWindowResize);
    mq?.removeEventListener?.('change', schedule);
    clearTimeout(debounce);
    cancelAnimationFrame(frame);
    release();
    clearInline();
  };
}

function acquireFilter(key, w, h, radius, pageW, pageH, cfg) {
  let entry = filters.get(key);
  // Если общий <svg> с фильтрами когда-то выпал из документа, url(#id) молча
  // перестаёт работать — тогда собираем заново.
  if (entry && entry.node.isConnected) {
    entry.refs++;
    return entry;
  }
  if (entry) filters.delete(key);

  const { mapUrl, scale } = buildDisplacementMap(w, h, radius, pageW, pageH, cfg);
  const id = `liquid-glass-${nextId++}`;
  const std = blurStd(cfg);

  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.setAttribute('id', id);
  // Пиксели у края берут фон на scale/2 дальше плюс разлёт размытия:
  // область фильтра должна выходить за панель, иначе углы станут прозрачными.
  const marginPx = (scale * (1 + cfg.chroma)) / 2 + 3 * std;
  const mx = (marginPx / w) * 100;
  const my = (marginPx / h) * 100;
  filter.setAttribute('x', `${-mx}%`);
  filter.setAttribute('y', `${-my}%`);
  filter.setAttribute('width', `${100 + 2 * mx}%`);
  filter.setAttribute('height', `${100 + 2 * my}%`);
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  // В скилле размытие идёт ПОСЛЕ сдвига. У него мат слабый (0.7 px), а у нашего окна
  // плотный (~18 px): размытие после сдвига стёрло бы линзу. Поэтому сначала матуем
  // фон, потом гнём уже матовый.
  const el = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    return node;
  };
  const steps = [
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: std, edgeMode: 'duplicate', result: 'frosted' }),
    el('feImage', { href: mapUrl, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }),
  ];
  let surface = 'frosted';
  if (cfg.clearEdge > 0) {
    // Кромка: почти чёткий фон, вырезанный по синему каналу карты и положенный
    // поверх матового. Так у края видно сам изгиб, а середина остаётся матовой.
    steps.push(
      el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 1.2, edgeMode: 'duplicate', result: 'sharp' }),
      el('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'edgeMask' }),
      el('feComposite', { in: 'sharp', in2: 'edgeMask', operator: 'in', result: 'sharpEdge' }),
      el('feComposite', { in: 'sharpEdge', in2: 'frosted', operator: 'over', result: 'surface' }),
    );
    surface = 'surface';
  }
  const bend = (k, result) => el('feDisplacementMap', {
    in: surface, in2: 'map', scale: scale * k, xChannelSelector: 'R', yChannelSelector: 'G', result,
  });
  if (cfg.chroma > 0) {
    // Три сдвига с разной силой, из каждого берём один цветовой канал и складываем.
    // Матрицы 4×5: оставить только R, только G или только B (альфа как была).
    const keep = [
      '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
      '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
      '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
    ];
    steps.push(
      bend(1 + cfg.chroma, 'bentR'),
      el('feColorMatrix', { in: 'bentR', type: 'matrix', values: keep[0], result: 'onlyR' }),
      bend(1, 'bentG'),
      el('feColorMatrix', { in: 'bentG', type: 'matrix', values: keep[1], result: 'onlyG' }),
      bend(1 - cfg.chroma, 'bentB'),
      el('feColorMatrix', { in: 'bentB', type: 'matrix', values: keep[2], result: 'onlyB' }),
      el('feComposite', { in: 'onlyR', in2: 'onlyG', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'rg' }),
      el('feComposite', { in: 'rg', in2: 'onlyB', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'bent' }),
    );
  } else {
    steps.push(bend(1, 'bent'));
  }
  steps.push(el('feColorMatrix', { in: 'bent', type: 'saturate', values: cfg.saturate }));

  filter.append(...steps);
  ensureDefs().firstChild.appendChild(filter);

  entry = { key, id, node: filter, refs: 1 };
  filters.set(key, entry);
  return entry;
}

function ensureDefs() {
  if (!defs || !defs.isConnected) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'fixed';
    svg.style.pointerEvents = 'none';
    svg.appendChild(document.createElementNS(SVG_NS, 'defs'));
    document.body.appendChild(svg);
    defs = svg;
  }
  return defs;
}

/**
 * Карта смещений: для каждого пикселя считаем, куда «смотрит» стекло.
 * Формулы перенесены 1:1 из container.js библиотеки. Возвращает картинку
 * (data: URL) и scale — максимальный сдвиг для feDisplacementMap.
 * Чистая математика вынесена в refractionField, чтобы её можно было тестировать.
 */
export function buildDisplacementMap(w, h, radius, pageW, pageH, cfg) {
  const { width: bw, height: bh, dx, dy, clear, scale } = refractionField(w, h, radius, pageW, pageH, cfg);
  // feDisplacementMap читает байт b как scale*(b/255 - 0.5). 128/255 ≠ 0.5, поэтому
  // «ноль» на 128 сдвигал бы всю середину на scale/510 px. Вычитаем эту поправку.
  const bias = scale * (128 / 255 - 0.5);
  const canvas = document.createElement('canvas');
  canvas.width = bw;
  canvas.height = bh;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(bw, bh);
  const data = img.data;
  for (let i = 0; i < bw * bh; i++) {
    data[i * 4] = clampByte(255 * (0.5 + (dx[i] - bias) / scale));
    data[i * 4 + 1] = clampByte(255 * (0.5 + (dy[i] - bias) / scale));
    data[i * 4 + 2] = clampByte(255 * clear[i]); // синий канал: где кромка прозрачная
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { mapUrl: canvas.toDataURL('image/png'), scale };
}

export function refractionField(w, h, radius, pageW, pageH, cfg = GLASS_PRESET) {
  const ss = Math.max(0.25, Math.min(SUPERSAMPLE, MAX_MAP_EDGE / Math.max(w, h)));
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

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}
