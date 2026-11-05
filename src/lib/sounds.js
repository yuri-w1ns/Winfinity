// Свои звуки Winfinity. Синтезируем через Web Audio: никаких файлов,
// весит 0 байт и звучит одинаково во всех браузерах.
// Системные уведомления браузер озвучивает сам, свой звук туда подставить нельзя,
// поэтому уведомления шлём «тихими» (silent) и играем наш звук сами.

let ctx = null;

function audio() {
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!Ctx) return null;
  ctx = ctx || new Ctx();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Одна нота: частота, начало (сек от «сейчас»), длина, громкость, тембр.
function tone(ac, freq, at, dur, vol = 0.22, type = 'sine') {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const SOUNDS = {
  // Конец фазы фокуса: три тона по нарастающей.
  chime: (ac) => [660, 880, 1100].forEach((f, i) => tone(ac, f, i * 0.18, 0.16, 0.25)),
  // Напоминание о задаче: мягкий «дзынь-дзынь», как колокольчик.
  remind: (ac) => {
    [[988, 0], [1319, 0.14]].forEach(([f, at]) => {
      tone(ac, f, at, 0.5, 0.18);
      tone(ac, f * 2, at, 0.25, 0.05, 'triangle'); // обертон — «стеклянный» призвук
    });
  },
  // Новый уровень: короткая фанфара-арпеджио.
  levelup: (ac) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(ac, f, i * 0.09, 0.22, 0.2, 'triangle'));
    tone(ac, 1568, 0.38, 0.6, 0.12);
  },
  // Отметил задачу: короткий «тик».
  done: (ac) => { tone(ac, 880, 0, 0.08, 0.15); tone(ac, 1320, 0.06, 0.12, 0.12); },
};

export function playSound(name) {
  try {
    const ac = audio();
    if (ac && SOUNDS[name]) SOUNDS[name](ac);
  } catch {
    // звук не критичен
  }
}
