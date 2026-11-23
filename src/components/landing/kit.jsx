import { Fragment, useEffect, useRef } from 'react';
import { STATS } from '../../data/stats';
import { STAT, STAT_ICON, DEMO_TASKS, demoState } from './data';
import { IconCheck, IconFlame, IconSnowflake, IconSearch, IconPlus, IconHome, IconTimer, IconCalendar, IconChat, IconChart, IconIdeas, IconFriends, IconSettings, IconAchievements } from '../Icons';

// Кусочки настоящего интерфейса Winfinity: те же стеклянные плашки, круглые галочки,
// значки XP и полоски характеристик, что и в приложении. Цвета берутся из переменных
// лендинга, поэтому каждый кусочек сам перекрашивается при смене темы и стиля.


export function TaskRow({ emoji, title, xp, done = false, onToggle, compact = false }) {
  const Tag = onToggle ? 'button' : 'div';
  return (
    <Tag type={onToggle ? 'button' : undefined} onClick={onToggle} className={`k-glass k-task ${done ? 'is-done' : ''} ${compact ? 'k-task--sm' : ''}`}
      aria-pressed={onToggle ? done : undefined}>
      <span className="k-check" aria-hidden="true">{done && <IconCheck className="w-3.5 h-3.5" />}</span>
      <span className="k-emoji" aria-hidden="true">{emoji}</span>
      <span className="k-task-title">{title}</span>
      {!done && <span className="k-xp">{xp} XP</span>}
    </Tag>
  );
}

export function QuestBar({ done = 0 }) {
  return (
    <div className="k-glass k-quests">
      <span aria-hidden="true">⚔️</span>
      <span className="k-quests-name">Квесты дня</span>
      <span className="k-quests-n">{done}/3</span>
      <b className="k-quests-bonus">бонус +25 XP</b>
    </div>
  );
}

export function StatList({ values, active, title = 'Характеристики' }) {
  return (
    <div className="k-stats">
      {title && <p className="k-label">{title}</p>}
      {STATS.map((s) => {
        const Icon = STAT_ICON[s.id];
        return (
          <div key={s.id} className={`k-stat ${active === s.id ? 'is-active' : ''}`}>
            <span className="k-stat-name"><Icon className="w-4 h-4" />{s.label}<b>{values[s.id]}/100</b></span>
            <span className="k-track"><i style={{ width: `${values[s.id]}%`, '--c': s.hex }} /></span>
          </div>
        );
      })}
    </div>
  );
}

export function AvatarLevel({ level = 1, progress = 0.2, src = '/icon/avatar-axolotl.webp', size = 104 }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <span className="k-ava" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="4" className="k-ava-track" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="4" stroke="#f59e0b" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - progress)} transform="rotate(-90 50 50)" className="k-ava-arc" />
      </svg>
      <img src={src} alt="" draggable="false" />
      <span className="k-lvl"><small>ур.</small>{level}</span>
    </span>
  );
}

export function XpToast({ xp = 20, stat = 'health' }) {
  const s = STAT[stat];
  const Icon = STAT_ICON[stat];
  return (
    <div className="k-glass k-toast">
      <span className="k-toast-ico" style={{ background: s.hex }}><Icon className="w-5 h-5" /></span>
      <span><b>+{xp} XP</b><small>{s.label}</small></span>
    </div>
  );
}

export function Achievement({ icon = '👣', title = 'Первый шаг', text = 'Первое выполненное дело' }) {
  return (
    <div className="k-glass k-ach">
      <span className="k-ach-ico" aria-hidden="true">{icon}</span>
      <span><small>Новое достижение</small><b>{title}</b><em>{text}</em></span>
    </div>
  );
}

export function StreakDays({ on = 5, frozen = 2, size = 34 }) {
  return (
    <div className="k-streak" aria-label={`Серия ${on} дней`}>
      {['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((d, i) => {
        const cls = i === frozen ? 'is-frozen' : i < on ? 'is-on' : '';
        return (
          <span key={d} className="k-day">
            <span className={`k-flame ${cls}`} style={{ width: size, height: size }}>
              {i === frozen ? <IconSnowflake className="w-1/2 h-1/2" /> : <IconFlame className="w-1/2 h-1/2" />}
            </span>
            <small>{d}</small>
          </span>
        );
      })}
    </div>
  );
}

export function FocusRing({ left, total = 25 * 60, size = 200 }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className="k-focus" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" className="k-focus-track" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" strokeLinecap="round" className="k-focus-arc"
          strokeDasharray={c} strokeDashoffset={c * (1 - left / total)} transform="rotate(-90 50 50)" />
      </svg>
      <span className="k-focus-time">{mm}:{ss}</span>
      <span className="k-focus-cap">Фокус · 25 / 5</span>
    </div>
  );
}

// Заголовок по словам: каждое слово выезжает из-под маски, когда заголовок показался.
export function Split({ text }) {
  return text.split(' ').map((w, i) => (
    <Fragment key={i}>{i > 0 && ' '}<span className="lp-w"><span style={{ '--i': i }}>{w}</span></span></Fragment>
  ));
}

// Шапка-«вырез» с логотипом, как в окне приложения.
export function Notch({ children = 'Главная' }) {
  return (
    <span className="k-notch">
      <b>WINFINITY</b><small>{children}</small>
    </span>
  );
}

const NAV = [IconHome, IconTimer, IconChart, IconChat, IconCalendar, IconIdeas, IconAchievements, IconFriends, IconSettings];

// Окно приложения целиком, как на компьютере: сайдбар с героем, задачи, поиск и кнопка «+».
// Опыт с только что отмеченной задачи летит дугой в кольцо уровня (координаты в размерах дизайна 1100×660).
const FLY_TO = { x: 126, y: 117 };

export function AppWindow({ step = 0 }) {
  const { done, values, level, progress, last } = demoState(step);
  const fresh = last && step <= DEMO_TASKS.length;
  const lvlUp = step === 3;
  return (
    <div className="k-window" aria-label="Окно приложения Winfinity">
      {fresh && (
        <span key={`fly${step}`} className="k-fly" aria-hidden="true"
          style={{ '--sx': '960px', '--sy': `${249 + (done - 1) * 70}px`, '--ex': `${FLY_TO.x}px`, '--ey': `${FLY_TO.y}px`, '--c': STAT[last.stat].hex }}>
          +{last.xp} XP
        </span>
      )}
      {fresh && <span key={`ping${step}`} className="k-ping" aria-hidden="true" />}
      {lvlUp && <span key="lvl" className="k-lvlup" aria-hidden="true">Уровень 2!</span>}
      <span className="k-dots" aria-hidden="true"><i /><i /><i /></span>
      <Notch />
      <aside className="k-side">
        <AvatarLevel level={level} progress={progress} size={92} />
        <p className="k-name">W1ns<small>Искатель</small></p>
        <StatList values={values} />
        <p className="k-label">Прогресс</p>
        <div className="k-stat"><span className="k-stat-name">Сегодня<b>{done}/4</b></span><span className="k-track"><i style={{ width: `${done * 25}%`, '--c': '#10b981' }} /></span></div>
        <div className="k-nav" aria-hidden="true">{NAV.map((I, i) => <span key={i} className={i === 0 ? 'is-on' : ''}><I className="w-4 h-4" /></span>)}</div>
      </aside>
      <div className="k-main">
        <div className="k-seg" aria-hidden="true"><span>Цели</span><span className="is-on">Задачи</span></div>
        <QuestBar done={Math.min(3, done)} />
        <div className="k-list">
          {DEMO_TASKS.map((t, i) => <TaskRow key={t.title} {...t} done={i < done} />)}
        </div>
        <div className="k-bottom" aria-hidden="true">
          <span className="k-glass k-search">Поиск задач…<IconSearch className="w-4 h-4" /></span>
          <span className="k-fab"><IconPlus className="w-6 h-6" /></span>
        </div>
      </div>
    </div>
  );
}

// То же приложение на телефоне: верхняя панель, задачи и нижнее меню.
export function PhoneApp({ step = 0 }) {
  const { done, level } = demoState(step);
  return (
    <div className="k-phone-screen">
      <div className="k-phone-top">
        <span className="k-glass k-pill"><img src="/icon/avatar-axolotl.webp" alt="" />Ур. {level}</span>
        <Notch />
        <span className="k-glass k-pill k-pill--round" aria-hidden="true">📁</span>
      </div>
      <div className="k-seg" aria-hidden="true"><span>Цели</span><span className="is-on">Задачи</span></div>
      <QuestBar done={Math.min(3, done)} />
      <div className="k-list">
        {DEMO_TASKS.slice(0, 3).map((t, i) => <TaskRow key={t.title} {...t} done={i < done} compact />)}
      </div>
      <div className="k-phone-nav" aria-hidden="true">
        <span><IconTimer className="w-4 h-4" />Фокус</span>
        <span><IconCalendar className="w-4 h-4" />Календарь</span>
        <span className="is-on"><i><IconHome className="w-5 h-5" /></i>Задачи</span>
        <span><IconChat className="w-4 h-4" />Наставник</span>
        <span>•••<br />Ещё</span>
      </div>
    </div>
  );
}

// Вписывает блок с размерами дизайна (w×h) в ширину родителя: --fit = ширина родителя / w.
export function Fit({ w, h, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = () => el.style.setProperty('--fit', String(el.clientWidth / w));
    set();
    if (!('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  return (
    <div ref={ref} className={`k-fit ${className}`} style={{ aspectRatio: `${w} / ${h}` }}>
      <div className="k-fit-in" style={{ width: w, height: h }}>{children}</div>
    </div>
  );
}
