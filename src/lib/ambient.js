// Фон для фокуса: дождь, шум и тёплый гул. Синтезируем через Web Audio,
// поэтому файлов нет и ничего не надо скачивать. Свои треки (биты) кладутся
// в public/audio и перечисляются в data/ambient.js — они играют по кругу.

let ctx = null;
let current = null; // { id, master, stop }
let volume = 0.5;

const FADE = 1.2; // сек, плавное появление и затухание

function audio() {
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!Ctx) return null;
  ctx = ctx || new Ctx();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Буфер шума на несколько секунд, зацикленный. color: white | pink | brown.
function noiseBuffer(ac, color, seconds = 6) {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else if (color === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
      } else {
        d[i] = w * 0.5;
      }
    }
    // Мягкие края, чтобы на стыке петли не щёлкало.
    const edge = Math.floor(ac.sampleRate * 0.05);
    for (let i = 0; i < edge; i++) {
      const k = i / edge;
      d[i] *= k;
      d[len - 1 - i] *= k;
    }
  }
  return buf;
}

function loopSource(ac, buffer) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  return src;
}

// Медленное «дыхание» громкости, чтобы звук не казался мёртвым.
function lfo(ac, target, rate, depth) {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.frequency.value = rate;
  amp.gain.value = depth;
  osc.connect(amp).connect(target);
  osc.start();
  return osc;
}

const BUILDERS = {
  // Дождь: розовый шум без низа и верха плюс шуршание капель повыше.
  rain(ac, out) {
    const body = loopSource(ac, noiseBuffer(ac, 'pink'));
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    const g = ac.createGain(); g.gain.value = 0.9;
    body.connect(hp).connect(lp).connect(g).connect(out);

    const drops = loopSource(ac, noiseBuffer(ac, 'white', 4));
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
    const dg = ac.createGain(); dg.gain.value = 0.12;
    drops.connect(bp).connect(dg).connect(out);
    const wobble = lfo(ac, dg.gain, 0.13, 0.05);

    body.start(); drops.start();
    return [body, drops, wobble];
  },
  // Глубокий шум: коричневый, как гул самолёта. Глушит разговоры вокруг.
  brown(ac, out) {
    const src = loopSource(ac, noiseBuffer(ac, 'brown'));
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = ac.createGain(); g.gain.value = 1;
    src.connect(lp).connect(g).connect(out);
    const breath = lfo(ac, g.gain, 0.06, 0.12);
    src.start();
    return [src, breath];
  },
  // Тёплый гул: низкий аккорд с биениями и чуть шума, как ambient-пад.
  drone(ac, out) {
    const pad = ac.createGain(); pad.gain.value = 0.1;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    pad.connect(lp).connect(out);
    const notes = [55, 82.4, 110, 110.6, 164.8];
    const oscs = notes.map((f, i) => {
      const o = ac.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.connect(pad);
      o.start();
      return o;
    });
    const filterSweep = lfo(ac, lp.frequency, 0.03, 250);
    const hiss = loopSource(ac, noiseBuffer(ac, 'brown'));
    const hg = ac.createGain(); hg.gain.value = 0.25;
    hiss.connect(hg).connect(out);
    hiss.start();
    return [...oscs, filterSweep, hiss];
  },
};

// Свой трек из public/audio: <audio> по кругу, подключённый в общую громкость.
function trackBuilder(src) {
  return (ac, out) => {
    const el = new Audio(src);
    el.loop = true;
    el.crossOrigin = 'anonymous';
    const node = ac.createMediaElementSource(el);
    node.connect(out);
    el.play().catch(() => {});
    // disconnect: иначе узел остаётся в графе звука, и каждая смена трека его копила.
    return [{ stop: () => { el.pause(); el.src = ''; node.disconnect(); } }];
  };
}

export function startAmbient(id, src) {
  if (current?.id === id) return;
  stopAmbient();
  const ac = audio();
  const build = src ? trackBuilder(src) : BUILDERS[id];
  if (!ac || !build) return;
  try {
    const master = ac.createGain();
    master.gain.setValueAtTime(0.0001, ac.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), ac.currentTime + FADE);
    master.connect(ac.destination);
    const nodes = build(ac, master);
    current = { id, master, nodes };
  } catch {
    current = null; // звук не критичен
  }
}

export function stopAmbient() {
  if (!current || !ctx) return;
  const { master, nodes } = current;
  current = null;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
  master.gain.exponentialRampToValueAtTime(0.0001, t + FADE / 2);
  setTimeout(() => {
    nodes.forEach((n) => { try { n.stop(); } catch { /* уже остановлен */ } });
    master.disconnect();
  }, (FADE / 2) * 1000 + 100);
}

export function setAmbientVolume(v) {
  volume = Math.min(1, Math.max(0, v));
  if (current && ctx) current.master.gain.setTargetAtTime(Math.max(0.0001, volume), ctx.currentTime, 0.1);
}

