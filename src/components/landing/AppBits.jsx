import { IconCheck, IconFlame, IconSnowflake } from '../Icons';
import { reducedMotion } from './motion';
import { STAT_META, useTick } from './shared';

const Glyph = ({ icon, className }) => { const I = icon; return <I className={className} />; };

// Кусочки настоящего интерфейса Winfinity для лендинга. У каждого корня data-ui:
// это продукт, у него свои скругления и тени, правила постера на них не действуют.

export function LevelCard({ level = 7, xp = 64, label, style }) {
  return (
    <div data-ui className="ui-card ui-level" style={style}>
      <span className="ui-badge"><small>ур.</small>{level}</span>
      <span className="ui-level-body">
        <b>{label || `${xp} / 100 XP`}</b>
        <span className="ui-bar"><i style={{ width: `${xp}%` }} /></span>
      </span>
    </div>
  );
}

export function StreakRow({ days = 7, frozen = 3, size = 34 }) {
  return (
    <div data-ui className="ui-streak" aria-label={`Серия ${days} дней`}>
      {['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((d, i) => (
        <span key={d} className="ui-day">
          <span className={`ui-flame ${i === frozen ? 'is-frozen' : i < days ? 'is-on' : ''}`} style={{ width: size, height: size }}>
            {i === frozen ? <IconSnowflake className="w-1/2 h-1/2" /> : <IconFlame className="w-1/2 h-1/2" />}
          </span>
          <small>{d}</small>
        </span>
      ))}
    </div>
  );
}

const TICKER = [
  { title: 'Зарядка 10 минут', xp: 10, stat: 'health' },
  { title: 'Тренировка в зале', xp: 40, stat: 'strength' },
  { title: 'Прочитать 20 страниц', xp: 20, stat: 'mind' },
];

// Список дел, которые отмечаются сами по одному: так в приложении копится опыт.
export function TaskTicker() {
  const tick = useTick(1500);
  const done = reducedMotion() ? 2 : tick % (TICKER.length + 2);
  return (
    <ul data-ui className="ui-card ui-tasks">
      {TICKER.map((t, i) => {
        const on = i < done;
        return (
          <li key={t.title} className={on ? 'is-done' : ''}>
            <span className="ui-check" style={on ? { background: STAT_META[t.stat].color, borderColor: STAT_META[t.stat].color } : undefined}>
              {on && <IconCheck className="w-3.5 h-3.5" />}
            </span>
            <span className="ui-task-title">{t.title}</span>
            <b>+{t.xp} XP</b>
          </li>
        );
      })}
    </ul>
  );
}

export function FocusRing({ size = 260 }) {
  const tick = useTick(1000);
  const total = 25 * 60;
  const left = total - ((7 * 60 + 12 + tick) % total);
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const r = 44;
  const circ = 2 * Math.PI * r;
  return (
    <div data-ui className="ui-focus" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="5" stroke="rgb(255 255 255 / 0.14)" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="#0abab5"
          strokeDasharray={circ} strokeDashoffset={circ * (left / total)} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset 1s linear' }} />
      </svg>
      <span className="ui-focus-time">{mm}:{ss}</span>
      <span className="ui-focus-cap">Фокус · 25 / 5</span>
    </div>
  );
}

export function StatBars({ values = { health: 62, strength: 48, mind: 74, success: 55 }, className = '' }) {
  return (
    <div data-ui className={`ui-card ui-stats ${className}`}>
      {Object.entries(STAT_META).map(([id, s]) => (
        <div key={id} className="ui-stat">
          <span className="ui-stat-name"><Glyph icon={s.icon} className="w-4 h-4" />{s.name}<b>{values[id]}</b></span>
          <span className="ui-bar"><i style={{ width: `${values[id]}%`, background: s.color }} /></span>
        </div>
      ))}
    </div>
  );
}

export function XpToast({ xp = 40, stat = 'health' }) {
  const s = STAT_META[stat];
  return (
    <div data-ui className="ui-toast">
      <span className="ui-toast-ico" style={{ background: s.color }}><Glyph icon={s.icon} className="w-5 h-5" /></span>
      <span><b>+{xp} XP</b><small>{s.name}</small></span>
    </div>
  );
}

// Экран приложения внутри телефона: сегодняшние дела и уровень.
export function PhoneScreen() {
  return (
    <div data-ui className="ui-screen">
      <div className="ui-status"><span>9:41</span><i /><span>100%</span></div>
      <p className="ui-screen-h">Сегодня</p>
      <TaskTicker />
      <div className="ui-card ui-mini ui-mini--dark"><span>Фокус</span><b>17:48</b></div>
      <div className="ui-card ui-mini"><span>Квесты дня</span><b>2 / 3</b></div>
      <div className="ui-card ui-mini"><span>Лига недели</span><b>2 место</b></div>
    </div>
  );
}
