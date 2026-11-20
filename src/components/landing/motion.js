import { useEffect } from 'react';

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Движение лендинга без библиотек:
// 1) --sy на корне: насколько прокручено хиро (параллакс плиток мозаики);
// 2) --p на каждом [data-progress]: прогресс от 0 до 1, пока блок проходит экран;
// 3) .is-in на [data-r], когда блок появился в экране (появление частей секций).
// Пишем CSS-переменные напрямую, без ререндеров React.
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
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
      revealed.forEach((el) => io.observe(el));
    }

    if (still) {
      root.querySelectorAll('[data-progress]').forEach((el) => el.style.setProperty('--p', '1'));
      return () => io?.disconnect();
    }

    const hero = root.querySelector('[data-hero]');
    const tracked = [...root.querySelectorAll('[data-progress]')];
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      if (hero) {
        const top = hero.getBoundingClientRect().top;
        if (top > -vh * 1.2) root.style.setProperty('--sy', String(Math.round(-top)));
      }
      tracked.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const p = clamp01((vh * 0.95 - r.top) / (r.height * 0.85));
        el.style.setProperty('--p', p.toFixed(3));
      });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    // Мышь над хиро: плитки мозаики чуть расходятся за курсором, каждая со своей глубиной.
    const fine = window.matchMedia?.('(pointer: fine)').matches;
    const onPointer = (e) => {
      root.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    if (fine && hero) hero.addEventListener('pointermove', onPointer);
    update();
    // capture: true — ловим прокрутку, даже если крутится не окно, а вложенный контейнер.
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onScroll);
    return () => {
      io?.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
      hero?.removeEventListener('pointermove', onPointer);
    };
  }, [rootRef]);
}
