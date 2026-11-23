import { useEffect, useState } from 'react';

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Опыт за саму страницу: гость получает XP за то, что пробует лендинг (как в приложении за дела).
// Каждое действие даёт опыт один раз; PageXp слушает событие и показывает уровень в меню.
const gained = new Set();
export const XP_EVENT = 'lp-xp';
export function gainXp(id, xp, label) {
  if (gained.has(id)) return;
  gained.add(id);
  window.dispatchEvent(new CustomEvent(XP_EVENT, { detail: { id, xp, label } }));
}
export const resetXp = () => gained.clear();
const SECTION_XP = { stat: 'Стороны жизни', steps: 'Три шага', pocket: 'Телефон', features: 'Возможности', heroes: 'Герои', looks: 'Темы', cta: 'Финиш' };

// Секция под серединой экрана: дошёл до неё — получил опыт за страницу.
function syncMood(moods, vh) {
  const mid = vh * 0.5;
  const cur = moods.find((el) => {
    const r = el.getBoundingClientRect();
    return r.top <= mid && r.bottom > mid;
  });
  const kind = cur?.dataset.mood.split('-')[0];
  if (SECTION_XP[kind]) gainXp(`sec-${kind}`, 10, SECTION_XP[kind]);
}

// Движение лендинга без библиотек. Пишем CSS-переменные напрямую, React не перерисовывается.
//  [data-scene]    — высокая секция с «липким» экраном внутри: --p от 0 до 1, пока её прокручиваешь;
//  [data-progress] — обычный блок: --p от 0 до 1, пока он проходит через экран;
//  [data-r]        — получает .is-in, когда показался (появление частей секций);
//  [data-hero]     — --mx/--my от курсора над хиро (плавающие карточки сдвигаются за мышью);
//  [data-mood]     — у секции свой фон (CSS); дошёл до секции — получил опыт за страницу.
export function useLandingMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    root.classList.add('lp-js');
    const still = reducedMotion();

    const revealed = root.querySelectorAll('[data-r]');
    let io = null;
    if (still || !('IntersectionObserver' in window)) {
      revealed.forEach((el) => el.classList.add('is-in'));
    } else {
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
      revealed.forEach((el) => io.observe(el));
    }

    const scenes = [...root.querySelectorAll('[data-scene]')];
    const passes = [...root.querySelectorAll('[data-progress]')];
    const moods = [...root.querySelectorAll('[data-mood]')];
    if (still) {
      // Без движения: липкие сцены показываем в конечном виде, они раскладываются обычным потоком.
      [...scenes, ...passes].forEach((el) => el.style.setProperty('--p', '1'));
      const onStill = () => syncMood(moods, window.innerHeight);
      document.addEventListener('scroll', onStill, { passive: true, capture: true });
      return () => { io?.disconnect(); document.removeEventListener('scroll', onStill, { capture: true }); };
    }

    // Карточки шагов: следующая наезжает — предыдущая уходит вглубь (--cover 0..1).
    const cards = [...root.querySelectorAll('[data-card]')];
    // Скорость прокрутки наклоняет бегущие строки (--skew), а остановился — они выпрямляются.
    let lastY = window.scrollY;
    let calm = 0;

    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      root.style.setProperty('--skew', `${Math.max(-10, Math.min(10, dy * -0.25)).toFixed(2)}deg`);
      clearTimeout(calm);
      calm = setTimeout(() => root.style.setProperty('--skew', '0deg'), 140);
      cards.forEach((el, i) => {
        const next = cards[i + 1];
        if (!next) return;
        const a = el.getBoundingClientRect();
        const b = next.getBoundingClientRect();
        el.style.setProperty('--cover', clamp01(1 - (b.top - a.top) / Math.max(1, a.height)).toFixed(3));
      });
      syncMood(moods, vh);
      scenes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const p = clamp01(-r.top / Math.max(1, r.height - vh));
        el.style.setProperty('--p', p.toFixed(4));
      });
      passes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        el.style.setProperty('--p', clamp01((vh - r.top) / (vh * 0.85)).toFixed(4));
      });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };

    const hero = root.querySelector('[data-hero]');
    const fine = window.matchMedia?.('(pointer: fine)').matches;
    const onPointer = (e) => {
      hero.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      hero.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    if (fine && hero) hero.addEventListener('pointermove', onPointer);

    update();
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onScroll);
    return () => {
      io?.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(calm);
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      hero?.removeEventListener('pointermove', onPointer);
    };
  }, [rootRef]);
}

// Номер шага сцены (0..count-1) по её прогрессу: нужен там, где от шага меняется текст, а не только CSS.
export function useSceneStep(ref, count) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return undefined;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      setStep(Math.min(count - 1, Math.floor(p * count)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    document.addEventListener('scroll', on, { passive: true, capture: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('scroll', on, { capture: true });
      window.removeEventListener('resize', on);
    };
  }, [ref, count]);
  return step;
}

// Тикает раз в ms, пока вкладка видна и человек не просил меньше движения.
export function useTick(ms) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setN((v) => v + 1); }, ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}
