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
  { n: 14, cap: 'уровней с новым героем' },
  { n: 1, cap: 'дело в день держит серию' },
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
    </section>
  );
}

// ---------- Липкая сцена: четыре характеристики по очереди ----------
const STAT_STORY = {
  health: { text: 'Сон, вода, прогулки, врач. Всё, что держит тело в порядке.', deeds: ['💧 Стакан воды утром', '🛌 Лечь до полуночи', '🚶 Прогулка 30 минут'] },
  strength: { text: 'Спорт и нагрузка. Зал, пробежка, турник, растяжка.', deeds: ['🏋️ Тренировка в зале', '🏃 Пробежка 5 км', '💪 50 отжиманий'] },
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
function WriteDeed() {
  const [text, setText] = useState('Пробежка 5 км');
  const [manual, setManual] = useState(null);
  const guess = guessDeed(text);
  const stat = manual || guess.stat || 'success';
  return (
    <div className="lp-step-demo">
      <label className="sr-only" htmlFor="deed-in">Твоё дело</label>
      <input id="deed-in" className="k-glass lp-input selectable" value={text} maxLength={40} autoComplete="off" spellCheck="false"
        placeholder="Например, прогулка" onChange={(e) => { setText(e.target.value); setManual(null); gainXp('write', 20, 'Записал дело'); }} />
      <div className="lp-pick" role="group" aria-label="Что качает дело">
        {STAT_IDS.map((id) => (
          <button key={id} type="button" className={`k-glass lp-pick-btn ${stat === id ? 'is-on' : ''}`} aria-pressed={stat === id}
            style={{ '--c': STAT[id].hex }} onClick={() => setManual(id)}>
            {STAT[id].icon} {STAT[id].label}
          </button>
        ))}
      </div>
      <TaskRow emoji={STAT[stat].icon} title={text.trim() || 'Новое дело'} xp={guess.xp} />
      <p className="lp-small">{SIZES[guess.size].label} · +{guess.xp} XP в {STAT[stat].label}</p>
    </div>
  );
}

function CheckDeed() {
  const [done, setDone] = useState(false);
  const [vals, setVals] = useState({ health: 34, strength: 22, mind: 41, success: 18 });
  const toggle = () => {
    setDone((d) => !d);
    if (!done) gainXp('check', 40, 'Отметил дело');
    setVals((v) => ({ ...v, strength: done ? 22 : 42 }));
  };
  return (
    <div className="lp-step-demo">
      <TaskRow emoji="🏋️" title="Тренировка в зале" xp={40} done={done} onToggle={toggle} />
      <div className={`lp-toast-slot ${done ? 'is-on' : ''}`} aria-live="polite">{done && <XpToast xp={40} stat="strength" />}</div>
      <div className="k-glass lp-mini-stats"><StatList values={vals} active={done ? 'strength' : null} title="" /></div>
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

const STEPS = [
  { n: 1, title: 'Запиши дело', text: 'Пиши как привык и выбери, что оно качает. Маленькое дело стоит 10 XP, обычное 20, большое 40.', demo: <WriteDeed /> },
  { n: 2, title: 'Отметь и получи опыт', text: 'Одно касание, и опыт уже в уровне и в нужной характеристике. Сразу видно, что день прошёл не зря.', demo: <CheckDeed /> },
  { n: 3, title: 'Расти в уровне', text: 'Каждый новый уровень со 2-го по 14-й открывает нового героя. А серия дней держит темп.', demo: <LevelUp /> },
];

export function Steps() {
  return (
    <section id="steps" className="lp-steps" data-mood="steps" aria-labelledby="steps-h">
      <h2 id="steps-h" className="lp-h2 lp-center" data-r><Split text="Три шага, и ты уже растёшь" /></h2>
      <div className="lp-stack">
        {STEPS.map(({ n, title, text, demo }) => (
          <article key={n} className="k-window lp-card" style={{ '--i': n - 1 }}>
            <span className="k-dots" aria-hidden="true"><i /><i /><i /></span>
            <div className="lp-card-copy">
              <span className="lp-card-n">{n}</span>
              <h3 className="lp-h3">{title}</h3>
              <p>{text}</p>
            </div>
            {demo}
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
            {REWARD_AVATARS.map((a) => (
              <li key={a.src} className="k-glass lp-hero-card">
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
