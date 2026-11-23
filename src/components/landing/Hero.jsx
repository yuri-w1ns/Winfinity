import { useTick, reducedMotion } from './motion';
import { AppWindow, PhoneApp, XpToast, Achievement, Fit } from './kit';
import { demoState } from './data';

// Хиро: окно настоящего приложения лежит под наклоном и выпрямляется, пока крутишь
// (сцена «выпрямления экрана», частый приём сайдов-продуктов на Awwwards).
// Задачи в окне сами отмечаются по одной: опыт растёт, полоски заполняются, уровень растёт.
// Вокруг окна плавают уведомления приложения, они сдвигаются за курсором.

const CYCLE = 7; // 4 задачи по очереди, потом пауза и всё сначала

export default function Hero({ onSignup, onDemo }) {
  const tick = useTick(1700);
  const step = reducedMotion() ? 3 : tick % CYCLE;
  const { last } = demoState(step);

  return (
    <header className="lp-hero" data-hero data-mood="hero">
      <div className="lp-hero-scene" data-scene>
        <div className="lp-hero-stick">
          <div className="lp-hero-copy">
            <h1 className="lp-h1">
              <span className="lp-line"><span>Прокачай себя,</span></span>
              <span className="lp-line"><span>как <em>героя</em></span></span>
            </h1>
            <p className="lp-lead lp-fade">Трекер дел, где каждое сделанное дело даёт опыт. Ты растёшь в уровне, а Здоровье, Сила, Разум и Успех заполняются, как в игре.</p>
            <div className="lp-actions lp-fade">
              <button type="button" className="lp-btn" onClick={onSignup}>Начать бесплатно</button>
              <button type="button" className="lp-btn lp-btn--ghost" onClick={onDemo}>Попробовать без регистрации</button>
            </div>
          </div>

          <div className="lp-hero-stage" aria-hidden="true">
            <div className="lp-hero-win">
              <Fit w={1100} h={660}><AppWindow step={step} /></Fit>
            </div>
            <div className="lp-hero-phone">
              <div className="lp-phone"><span className="lp-island" /><PhoneApp step={step} /></div>
            </div>
            <div className="lp-float lp-float--a" style={{ '--k': 1.4 }}>
              {last ? <XpToast key={step} xp={last.xp} stat={last.stat} /> : <XpToast xp={20} stat="health" />}
            </div>
            <div className="lp-float lp-float--b" style={{ '--k': -1 }}>
              <Achievement />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
