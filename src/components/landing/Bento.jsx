import Mascot from '../onboarding/Mascot';
import { useTick } from './motion';
import { FocusRing, StreakDays, Split } from './kit';
import { IconCheck } from '../Icons';

// Возможности сеткой из стеклянных плиток разного размера (бенто-сетка Givingli / Pixlspace на Awwwards).
// Плитка наклоняется за курсором, по стеклу бежит блик: --rx/--ry/--gx/--gy ставит onMove.

const LEAGUE = [
  { name: 'Аня', xp: 410, src: '/icon/avatar-fox.webp' },
  { name: 'Ты', xp: 360, src: '/icon/avatar-axolotl.webp', me: true },
  { name: 'Максим', xp: 300, src: '/icon/avatar-lion.webp' },
  { name: 'Оля', xp: 240, src: '/icon/avatar-owl.webp' },
];
// Квесты из настоящего каталога приложения: два на самую слабую характеристику и один на другую.
const QUESTS = [
  { t: '💧 Выпить 2 литра воды', done: true },
  { t: '😴 Лечь спать до 23:30', done: true },
  { t: '💪 30 отжиманий за день', done: false },
];
// Тепловая карта недель: насколько активным был каждый день (0..4).
const HEAT = [0, 1, 2, 1, 3, 0, 2, 2, 3, 4, 1, 2, 3, 1, 0, 2, 4, 3, 2, 1, 3, 3, 4, 2, 1, 0, 2, 3, 4, 4, 2, 3, 1, 2, 4];

function onMove(e) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
  el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
  el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
}
function onLeave(e) {
  ['--rx', '--ry'].forEach((k) => e.currentTarget.style.setProperty(k, '0deg'));
}

function Tile({ area, title, text, children, d = 0 }) {
  return (
    <article className={`k-glass lp-tile lp-tile--${area}`} onPointerMove={onMove} onPointerLeave={onLeave} data-r style={{ '--d': d }}>
      <div className="lp-tile-copy">
        <h3 className="lp-h3">{title}</h3>
        {text && <p>{text}</p>}
      </div>
      <div className="lp-tile-pic" aria-hidden="true">{children}</div>
    </article>
  );
}

export default function Bento() {
  const tick = useTick(1000);
  // Лига живая: «Ты» набираешь опыт и обгоняешь Аню, потом всё по кругу.
  const meXp = 360 + Math.min(90, (tick % 24) * 6);
  const league = LEAGUE.map((r) => (r.me ? { ...r, xp: meXp } : r));
  const rank = [...league].sort((x, y) => y.xp - x.xp).map((r) => r.name);
  const lastQuest = tick % 8 >= 4;
  const total = 25 * 60;
  const left = total - ((7 * 60 + 12 + tick) % total);
  return (
    <section id="features" className="lp-bento" data-mood="features" aria-labelledby="bento-h">
      <h2 id="bento-h" className="lp-h2 lp-center" data-r><Split text="Всё, чтобы не сдуться через неделю" /></h2>
      <div className="lp-grid">
        <Tile area="focus" title="Фокус-таймер" text="25 минут работы, 5 отдыха. Каждые 25 минут фокуса дают 5 XP." d={0}>
          <FocusRing left={left} size={210} />
        </Tile>
        <Tile area="gir" title="Наставник Гир" text="Разбивает большое дело на шаги и подсказывает, с чего начать." d={1}>
          <div className="lp-chat">
            <p className="lp-bubble lp-bubble--me">Хочу выучить английский</p>
            <p className="lp-bubble">Начнём с малого: 15 минут слов каждый день. Добавить в задачи?</p>
            <Mascot mood="hint" className="lp-gir" />
          </div>
        </Tile>
        <Tile area="league" title="Лига недели" text="Соревнуйся по опыту с теми, кто растёт в твоём темпе." d={2}>
          <ol className="lp-league">
            {league.map((r) => {
              const at = rank.indexOf(r.name);
              return <li key={r.name} className={`k-glass ${r.me ? 'is-me' : ''}`} style={{ '--r': at }}><span>{at + 1}</span><img src={r.src} alt="" loading="lazy" />{r.name}<b>{r.xp} XP</b></li>;
            })}
          </ol>
        </Tile>
        <Tile area="quests" title="Квесты дня" text="Три задания каждый день, два из них на самую слабую сторону. За все три бонус +25 XP." d={1}>
          <ul className="lp-quests">
            {QUESTS.map((q, i) => {
              const done = q.done || (i === 2 && lastQuest);
              return <li key={q.t} className={`k-glass ${done ? 'is-done' : ''}`}><span className="k-check">{done && <IconCheck className="w-3 h-3" />}</span>{q.t}</li>;
            })}
          </ul>
          <span className={`lp-quest-bonus ${lastQuest ? 'is-on' : ''}`}>Все три! Бонус +25 XP</span>
        </Tile>
        <Tile area="streak" title="Серия и заморозка" text="Одно дело в день держит огонь. Пропустил день, раз в неделю спасёт заморозка." d={2}>
          <StreakDays on={6} frozen={3} size={36} />
        </Tile>
        <Tile area="friends" title="Друзья, дуэли и отряды" text="Вызови друга на дуэль или собери отряд на общую цель." d={3}>
          <span className="lp-faces">{['dino', 'octo', 'frog', 'monkey', 'panda'].map((a) => <img key={a} src={`/icon/avatar-${a}.webp`} alt="" loading="lazy" />)}</span>
        </Tile>
        <Tile area="heat" title="Аналитика" text="Тепловая карта дней и графики опыта показывают, где ты просел." d={2}>
          <span className="lp-heat">{HEAT.map((v, i) => <i key={i} style={{ '--v': v, '--n': i }} />)}</span>
        </Tile>
      </div>
    </section>
  );
}
