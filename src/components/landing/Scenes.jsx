import { useRef, useState } from 'react';
import { guessDeed, SIZES, STAT_IDS } from '../../lib/deedGuess';
import { REWARD_AVATARS } from '../../data/avatars';
import { useSceneStep, useTick, reducedMotion, gainXp } from './motion';
import { STATS } from '../../data/stats';
import { AvatarLevel, StatList, TaskRow, XpToast, Achievement, StreakDays, Split } from './kit';
import { STAT, STAT_ICON } from './data';

// ---------- Цифры (счётчики прокручиваются, когда полоса появилась) ----------
const FACTS = [
  { n: 4, cap: 'характеристики героя' },
  { n: 3, cap: 'квеста каждый день' },
  { n: 13, cap: 'героев открываются за уровни' },
  { n: 1, cap: 'дело в день держит серию' },
];

// Бегущие строки настоящих дел: за каждым — опыт в своей характеристике.
const MARQUEE_A = [
  { t: '💧 Стакан воды утром', s: 'health', xp: 10 }, { t: '🏋️ Тренировка в зале', s: 'strength', xp: 40 },
  { t: '📚 20 страниц книги', s: 'mind', xp: 20 }, { t: '🎧 Доделать бит', s: 'success', xp: 40 },
  { t: '🛌 Лечь до полуночи', s: 'health', xp: 20 }, { t: '🇬🇧 Урок английского', s: 'mind', xp: 20 },
  { t: '📨 Отправить резюме', s: 'success', xp: 20 },
];
const MARQUEE_B = [
  { t: '🏃 Пробежка 5 км', s: 'strength', xp: 40 }, { t: '💻 Глава курса по React', s: 'mind', xp: 40 },
  { t: '🚶 Прогулка 30 минут', s: 'health', xp: 20 }, { t: '✅ Закрыть задачу по работе', s: 'success', xp: 20 },
  { t: '💪 50 отжиманий', s: 'strength', xp: 20 }, { t: '🧘 10 минут растяжки', s: 'strength', xp: 10 },
  { t: '🥗 Приготовить ужин', s: 'health', xp: 20 },
];

function Roll({ n }) {
  return (
    <span className="lp-roll" aria-hidden="true">
      {String(n).split('').map((d, i) => (
        <span key={i} className="lp-roll-col" style={{ '--n': d }}>
          {Array.from({ length: 10 }, (_, k) => <span key={k}>{k}</span>)}
        </span>
      ))}
    </span>
  );
}

export function Facts() {
  return (
    <section className="lp-facts" data-mood="hero" aria-label="Winfinity в цифрах">
      <div className="k-glass lp-facts-bar" data-r="clip">
        {FACTS.map((f) => (
          <p key={f.cap} className="lp-fact"><span className="sr-only">{f.n}</span><Roll n={f.n} /><small>{f.cap}</small></p>
        ))}
      </div>
      <div className="lp-marquee" aria-hidden="true">
        {[MARQUEE_A, MARQUEE_B].map((row, r) => (
          <div key={r} className={`lp-marquee-row ${r ? 'is-back' : ''}`}>
            {[0, 1].map((copy) => (
              <span key={copy} className="lp-marquee-set">
                {row.map((d) => <span key={d.t} className="k-glass lp-deed" style={{ '--c': STAT[d.s].hex }}>{d.t}<b>+{d.xp}</b></span>)}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Липкая сцена: четыре характеристики по очереди ----------
const STAT_STORY = {
  health: { text: 'Сон, вода, прогулки, врач. Всё, что держит тело в порядке.', deeds: ['💧 Стакан воды утром', '🛌 Лечь до полуночи', '🚶 Прогулка 30 минут'] },
  strength: { text: 'Спорт и нагрузка. Зал, пробежка, турник, плавание.', deeds: ['🏋️ Тренировка в зале', '🏃 Пробежка 5 км', '💪 50 отжиманий'] },
  mind: { text: 'Учёба и новые навыки. Книги, языки, курсы.', deeds: ['📚 Почитать 20 страниц', '🇬🇧 Урок английского', '💻 Глава курса по React'] },
  success: { text: 'Работа, деньги и свои проекты. То, что двигает жизнь вперёд.', deeds: ['🎧 Доделать бит', '📨 Отправить резюме', '✅ Закрыть задачу по работе'] },
};
const BASE = { health: 24, strength: 18, mind: 30, success: 12 };
const GOAL = { health: 62, strength: 55, mind: 71, success: 48 };

export function StatScene() {
  const ref = useRef(null);
  const still = reducedMotion();
  const step = useSceneStep(ref, STATS.length);
  const active = STATS[still ? 0 : step].id;
  const values = Object.fromEntries(STATS.map((s, i) => [s.id, still || i <= step ? GOAL[s.id] : BASE[s.id]]));
  const story = STAT_STORY[active];
  const Icon = STAT_ICON[active];

  return (
    <section id="stats" ref={ref} className="lp-scene lp-stats" data-scene data-mood={`stat-${active}`} aria-labelledby="stats-h">
      <div className="lp-stick">
        <div className="lp-stats-in">
          <div className="lp-stats-copy">
            <h2 id="stats-h" className="lp-h2" data-r><Split text="Каждое дело качает одну из четырёх сторон жизни" /></h2>
            <ol className="lp-stats-tabs">
              {STATS.map((s) => (
                <li key={s.id} className={s.id === active ? 'is-on' : ''} style={{ '--c': s.hex }}>{s.label}</li>
              ))}
            </ol>
            <div className="k-glass lp-stats-card" key={active}>
              <p className="lp-stats-name" style={{ color: STAT[active].hex }}><Icon className="w-5 h-5" />{STAT[active].label}</p>
              <p>{story.text}</p>
              <ul className="lp-chips">{story.deeds.map((d) => <li key={d} className="k-glass">{d}</li>)}</ul>
            </div>
          </div>
          <div className="k-glass lp-stats-hero" aria-hidden="true">
            <AvatarLevel level={5} progress={0.15 + step * 0.2} src="/icon/avatar-pug.webp" size={128} />
            <p className="k-name">Твой герой<small>ур. 5 · Мопс</small></p>
            <StatList values={values} active={active} title="" />
          </div>
        </div>
        <div className="lp-dots" aria-hidden="true">{STATS.map((s) => <i key={s.id} className={s.id === active ? 'is-on' : ''} />)}</div>
      </div>
    </section>
  );
}

// ---------- Три шага: карточки накрывают друг друга при прокрутке ----------
// Шаги связаны: дело, записанное в первом, отмечаешь во втором, и опыт идёт в его характеристику.
const START = { health: 34, strength: 22, mind: 41, success: 18 };

function WriteDeed({ text, setText, stat, setStat, guess }) {
  return (
    <div className="lp-step-demo">
      <label className="sr-only" htmlFor="deed-in">Твоё дело</label>
      <input id="deed-in" className="k-glass lp-input selectable" value={text} maxLength={40} autoComplete="off" spellCheck="false"
        placeholder="Например, прогулка" onChange={(e) => { setText(e.target.value); setStat(null); gainXp('write', 20, 'Записал дело'); }} />
      <div className="lp-pick" role="group" aria-label="Что качает дело">
        {STAT_IDS.map((id) => (
          <button key={id} type="button" className={`k-glass lp-pick-btn ${stat === id ? 'is-on' : ''}`} aria-pressed={stat === id}
            style={{ '--c': STAT[id].hex }} onClick={() => setStat(id)}>
            {STAT[id].icon} {STAT[id].label}
          </button>
        ))}
      </div>
      <TaskRow emoji={STAT[stat].icon} title={text.trim() || 'Новое дело'} xp={guess.xp} />
      <p className="lp-small">{SIZES[guess.size].label} · +{guess.xp} XP в {STAT[stat].label} · ниже отметь его</p>
    </div>
  );
}

function CheckDeed({ title, stat, xp }) {
  const [done, setDone] = useState(false);
  const toggle = () => {
    if (!done) gainXp('check', 40, 'Отметил дело');
    setDone(!done);
  };
  const vals = done ? { ...START, [stat]: Math.min(100, START[stat] + xp) } : START;
  return (
    <div className="lp-step-demo">
      <TaskRow emoji={STAT[stat].icon} title={title} xp={xp} done={done} onToggle={toggle} />
      <div className={`lp-toast-slot ${done ? 'is-on' : ''}`} aria-live="polite">{done && <XpToast xp={xp} stat={stat} />}</div>
      <div className="k-glass lp-mini-stats"><StatList values={vals} active={done ? stat : null} title="" /></div>
      <p className="lp-small">{done ? 'Готово. Нажми ещё раз, чтобы снять отметку.' : 'Нажми на кружок слева, чтобы отметить.'}</p>
    </div>
  );
}

function LevelUp() {
  const tick = useTick(1400);
  const phase = reducedMotion() ? 3 : tick % 5;
  const level = phase >= 3 ? 8 : 7;
  const progress = phase >= 3 ? 0.08 : [0.55, 0.75, 0.95][phase];
  return (
    <div className="lp-step-demo lp-step-demo--lvl">
      <AvatarLevel level={level} progress={progress} src={phase >= 3 ? '/icon/avatar-monkey.webp' : '/icon/avatar-robot.webp'} size={140} />
      <div className={`lp-lvl-note ${phase >= 3 ? 'is-on' : ''}`}><Achievement icon="🐵" title="Уровень 8" text="Открыт новый герой: Обезьяна" /></div>
      <div className="k-glass lp-step-streak"><StreakDays on={6} frozen={3} size={30} /></div>
    </div>
  );
}

const STEP_TEXT = [
  { title: 'Запиши дело', text: 'Пиши как привык и выбери, что оно качает. Маленькое дело стоит 10 XP, обычное 20, большое 40.' },
  { title: 'Отметь и получи опыт', text: 'Одно касание, и опыт уже в уровне и в нужной характеристике. Сразу видно, что день прошёл не зря.' },
  { title: 'Расти в уровне', text: 'Каждый новый уровень со 2-го по 14-й открывает нового героя. А серия дней держит темп.' },
];

export function Steps() {
  const [text, setText] = useState('Пробежка 5 км');
  const [manual, setManual] = useState(null);
  const guess = guessDeed(text);
  const stat = manual || guess.stat || 'success';
  const title = text.trim() || 'Новое дело';
  const demos = [
    <WriteDeed key="w" text={text} setText={setText} stat={stat} setStat={setManual} guess={guess} />,
    <CheckDeed key="c" title={title} stat={stat} xp={guess.xp} />,
    <LevelUp key="l" />,
  ];
  return (
    <section id="steps" className="lp-steps" data-mood="steps" aria-labelledby="steps-h">
      <h2 id="steps-h" className="lp-h2 lp-center" data-r><Split text="Три шага, и ты уже растёшь" /></h2>
      <div className="lp-stack">
        {STEP_TEXT.map(({ title: h, text: t }, i) => (
          <article key={h} className="k-window lp-card" data-card style={{ '--i': i }}>
            <span className="k-dots" aria-hidden="true"><i /><i /><i /></span>
            <div className="lp-card-copy">
              <span className="lp-card-n">{i + 1}</span>
              <h3 className="lp-h3">{h}</h3>
              <p>{t}</p>
            </div>
            {demos[i]}
          </article>
        ))}
      </div>
    </section>
  );
}

// ---------- Герои: лента едет вбок, пока крутишь вниз ----------
export function Heroes() {
  return (
    <section id="heroes" className="lp-scene lp-heroes" data-scene data-mood="heroes" aria-labelledby="heroes-h">
      <div className="lp-stick">
        <div className="k-glass lp-heroes-head">
          <h2 id="heroes-h" className="lp-h2" data-r><Split text="Новый уровень, новый герой" /></h2>
          <p className="lp-lead">Три героя есть с первого дня. Ещё тринадцать открываются по одному на каждом уровне.</p>
        </div>
        <div className="lp-track-wrap">
          <ul className="lp-track">
            {['axolotl', 'monster', 'chameleon'].map((a) => (
              <li key={a} className="k-glass lp-hero-card is-open">
                <img src={`/icon/avatar-${a}.webp`} alt="" loading="lazy" draggable="false" />
                <b>С первого дня</b>
              </li>
            ))}
            {REWARD_AVATARS.map((a, i) => (
              <li key={a.src} className="k-glass lp-hero-card" style={{ '--k': ((i + 1) / (REWARD_AVATARS.length + 1)).toFixed(3) }}>
                <span className="lp-lock" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                </span>
                <img src={a.src} alt="" loading="lazy" draggable="false" />
                <b>{a.name}</b><small>ур. {a.level}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
