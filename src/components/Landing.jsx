import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Mascot from './onboarding/Mascot';
import Hero from './landing/Hero';
import { Facts, StatScene, Steps, Heroes } from './landing/Scenes';
import Pocket from './landing/Pocket';
import Bento from './landing/Bento';
import Looks from './landing/Looks';
import { Split } from './landing/kit';
import { useLandingMotion, reducedMotion, gainXp } from './landing/motion';
import PageXp from './landing/PageXp';
import { applyAccent, applyStyle, applyTheme, getAccent, getStyle, getTheme, resolveTheme, setAccent, setStyle, setTheme } from '../lib/appearance';
import './landing/landing.css';

// Приветственная страница до входа. Она сделана из того же материала, что и приложение:
// стеклянные окна на мраморе (или неоморфизм), бирюзовый акцент, шрифт Onest.
// Все картинки на странице — живые кусочки интерфейса, а не скриншоты.

const SunIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a7 7 0 0 0 10.7 10.7Z" />
  </svg>
);

const readLook = () => ({ style: getStyle(), theme: resolveTheme(getTheme()), accent: getAccent() });

export default function Landing({ onSignup, onSignin, onDemo }) {
  const root = useRef(null);
  const [look, setLook] = useState(readLook);
  useLandingMotion(root);

  // Пока открыт лендинг, стиль приложения на <html> выключаем: его правила (например, «без размытия»
  // для неоморфизма) ломали бы стеклянные превью. Тему ставим, чтобы полосы прокрутки были в тон.
  // Уходя со страницы, возвращаем то, что сохранено.
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.style = 'landing';
    return () => { applyStyle(); applyTheme(); applyAccent(); };
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = look.theme; }, [look.theme]);

  // Новая тема раскрывается кругом от нажатой кнопки (View Transitions). Где их нет, меняется сразу.
  const changeLook = useCallback((patch, e) => {
    const next = (prev) => ({ ...prev, ...patch });
    if (!document.startViewTransition || reducedMotion() || !e) { setLook(next); return; }
    const x = e.clientX || window.innerWidth / 2;
    const y = e.clientY || window.innerHeight / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(() => flushSync(() => setLook(next)));
    t.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
  }, []);

  const keepLook = () => { setStyle(look.style); setTheme(look.theme); setAccent(look.accent); };

  return (
    <div ref={root} className="lp neu-skip selectable" data-mood="hero" data-wall="a" data-s={look.style} data-t={look.theme} data-a={look.accent}>
      <div className="lp-bg" aria-hidden="true">
        <i className="lp-wall lp-wall--a" /><i className="lp-wall lp-wall--b" /><i className="lp-wall lp-wall--c" />
        <i className="lp-mood" /><i className="lp-grain" />
      </div>

      <nav className="k-glass lp-nav" aria-label="Главное меню">
        <a href="/welcome" className="lp-mark" aria-label="Winfinity, на главную">
          <img src="/icon/logo-mark.png" alt="" draggable="false" /><b>WINFINITY</b>
        </a>
        <span className="lp-links">
          <a href="#steps">Как это работает</a>
          <a href="#features">Возможности</a>
          <a href="#looks">Темы</a>
        </span>
        <PageXp onSignup={onSignup} />
        <button type="button" className="lp-mode" aria-label={look.theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          onClick={(e) => { changeLook({ theme: look.theme === 'dark' ? 'light' : 'dark' }, e); gainXp('look-theme', 10, 'Сменил тему'); }}>
          {look.theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
        <button type="button" className="lp-signin" onClick={onSignin}>Войти</button>
      </nav>

      <Hero onSignup={onSignup} onDemo={onDemo} />

      <main>
        <Facts />
        <StatScene />
        <Steps />
        <Pocket />
        <Bento />
        <Heroes />
        <Looks look={look} onChange={changeLook} onKeep={keepLook} />

        <section className="lp-cta" data-mood="cta" aria-labelledby="cta-h">
          <div className="k-window lp-cta-in" data-r="rise">
            <span className="k-dots" aria-hidden="true"><i /><i /><i /></span>
            <Mascot mood="hi" className="lp-cta-gir" />
            <h2 id="cta-h" className="lp-h2"><Split text="Первый уровень уже сегодня" /></h2>
            <p className="lp-lead">Регистрация занимает минуту. Гир, твой проводник, покажет, что к чему.</p>
            <div className="lp-actions lp-actions--center">
              <button type="button" className="lp-btn" onClick={onSignup}>Создать аккаунт</button>
              <button type="button" className="lp-btn lp-btn--ghost" onClick={onDemo}>Сначала посмотреть</button>
            </div>
            <p className="lp-small">Бесплатно, без карты. Гостевой прогресс потом переносится в аккаунт.</p>
          </div>
        </section>
      </main>

      <footer className="k-glass lp-foot">
        <a href="/welcome" className="lp-mark"><img src="/icon/logo-mark.png" alt="" draggable="false" /><b>WINFINITY</b></a>
        <span className="lp-foot-links">
          <a href="#features">Возможности</a>
          <a href="#looks">Темы</a>
          <a href="/privacy">Конфиденциальность</a>
          <button type="button" onClick={onSignin}>Войти</button>
        </span>
        <span className="lp-small">© {new Date().getFullYear()} Winfinity</span>
      </footer>
    </div>
  );
}
