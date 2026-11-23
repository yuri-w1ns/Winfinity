import { PhoneApp, Achievement, XpToast, StreakDays, QuestBar, Fit, Split } from './kit';
import { useTick, reducedMotion } from './motion';

// Телефон в квадрате, а интерфейс вылезает за его рамки (приём с neoleaf.bytetown.agency).
// --p (0→1) ставит motion.js, пока блок проходит экран: карточки разъезжаются из экрана наружу.

const OUT = [
  { key: 'ach', x: -58, y: -34, r: -5, el: <Achievement /> },
  { key: 'xp', x: 56, y: -40, r: 6, el: <XpToast xp={40} stat="strength" /> },
  { key: 'quest', x: 64, y: 16, r: 3, el: <QuestBar done={2} /> },
  { key: 'streak', x: -52, y: 36, r: -4, el: <div className="k-glass lp-out-pad"><StreakDays on={5} frozen={2} size={26} /></div> },
];

export default function Pocket() {
  const tick = useTick(1700);
  const step = reducedMotion() ? 2 : tick % 6;
  return (
    <section id="pocket" className="lp-pocket" data-mood="pocket" aria-labelledby="pocket-h">
      <div className="k-glass lp-pocket-copy">
        <h2 id="pocket-h" className="lp-h2" data-r><Split text="Весь рост в кармане" /></h2>
        <p className="lp-lead" data-r="blur" style={{ '--d': 1 }}>Winfinity ставится на телефон как приложение: своя иконка на экране, без строки браузера. Отметил дело в метро, и уровень уже вырос.</p>
        <ul className="lp-ticks" data-r="list" style={{ '--d': 2 }}>
          <li>Задачи, привычки и большие цели</li>
          <li>Напоминания, чтобы не забыть про серию</li>
          <li>Прогресс общий для телефона и компьютера</li>
        </ul>
      </div>
      <div className="lp-pocket-stage" data-progress aria-hidden="true">
        <div className="lp-square" />
        <div className="lp-phone lp-phone--tilt"><Fit w={280} h={600}><span className="lp-island" /><PhoneApp step={step} /></Fit></div>
        {OUT.map((o) => (
          <div key={o.key} className={`lp-out lp-out--${o.key}`} style={{ '--x': o.x, '--y': o.y, '--r': `${o.r}deg` }}>{o.el}</div>
        ))}
      </div>
    </section>
  );
}
