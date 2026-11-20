import { useRef } from 'react';
import Mascot from './onboarding/Mascot';
import { LevelCard, StreakRow, TaskTicker, FocusRing } from './landing/AppBits';
import HandPhone from './landing/HandPhone';
import DeedLab from './landing/DeedLab';
import ThemeLab from './landing/ThemeLab';
import { useLandingMotion } from './landing/motion';
import './landing/landing.css';

// Приветственная страница до входа. Она собрана из цветных глав:
// каждая глава закрашена цветом одной из четырёх характеристик героя.
// Картинки — живые кусочки самого приложения, а не скриншоты.

const LEAGUE = [
  { name: 'Аня', xp: 410, avatar: '/icon/avatar-fox.webp' },
  { name: 'Ты', xp: 360, avatar: '/icon/avatar-axolotl.webp', me: true },
  { name: 'Максим', xp: 300, avatar: '/icon/avatar-lion.webp' },
  { name: 'Оля', xp: 240, avatar: '/icon/avatar-owl.webp' },
];

const WORD = [
  ['W', '#0abab5', 100], ['I', '#ff4f64', 72], ['N', '#ffb21e', 88], ['F', '#2f5bff', 64, '#fff'],
  ['I', '#19c37d', 94], ['N', '#0b0b0c', 78, '#fff'], ['I', '#ff4f64', 60], ['T', '#0abab5', 86], ['Y', '#ffb21e', 100],
];

function Tile({ area, i, k = 0, bg, children, ink = '#0b0b0c' }) {
  return (
    <div className="lp-tile" data-area={area} style={{ gridArea: area, '--i': i, background: bg, color: ink }}>
      <div className="lp-par" style={{ '--k': k }}>{children}</div>
    </div>
  );
}

export default function Landing({ onSignup, onSignin, onDemo }) {
  const root = useRef(null);
  useLandingMotion(root);

  return (
    <div ref={root} className="lp neu-skip selectable">
      {/* ---------- Хиро ---------- */}
      <header className="lp-hero" data-hero>
        <nav className="lp-nav" aria-label="Главное меню">
          <a href="/welcome" className="lp-mark" aria-label="Winfinity, на главную">
            <img src="/icon/logo-mark.png" alt="" draggable="false" />WINFINITY
          </a>
          <div className="lp-tab">
            <a href="#features">Возможности</a>
            <a href="#deeds">Опыт</a>
            <a href="#themes">Темы</a>
          </div>
          <button type="button" className="lp-signin" onClick={onSignin}>Войти</button>
        </nav>

        <div className="lp-band" aria-hidden="true">
          <Tile area="lvl" i={0} k={-0.12} bg="#2f5bff">
            <div className="lp-center"><LevelCard level={7} xp={64} /></div>
          </Tile>
          <Tile area="hp" i={1} k={0.1} bg="#ff4f64">
            <div className="lp-statword"><span>Здоровье</span><b>+10</b></div>
          </Tile>
          <Tile area="ava" i={2} k={-0.06} bg="#ffb21e">
            <img src="/icon/avatar-fox.webp" alt="" />
          </Tile>
          <Tile area="str" i={3} k={0.14} bg="#0b0b0c" ink="#fff">
            <div className="lp-center"><StreakRow /></div>
          </Tile>
          <Tile area="suc" i={4} k={0.08} bg="#19c37d">
            <div className="lp-statword"><span>Успех</span><b>+40</b></div>
          </Tile>
          <Tile area="ava2" i={5} k={-0.1} bg="#f1f1ef">
            <img src="/icon/avatar-lion.webp" alt="" />
          </Tile>
          <Tile area="task" i={6} k={-0.05} bg="#f1f1ef">
            <div className="lp-center"><TaskTicker /></div>
          </Tile>
          <Tile area="gir" i={7} k={0.12} bg="#0abab5">
            <div className="lp-center"><Mascot mood="hi" className="w-[70%] h-[70%]" /></div>
          </Tile>
        </div>

        <div className="lp-under">
          <p className="lp-stand lp-fade">
            Трекер дел, где каждое сделанное дело даёт опыт, а ты растёшь в уровне, как герой в игре.
          </p>
          <div className="lp-hero-main">
            <h1 className="lp-xl lp-title">
              <span className="lp-line"><span>Прокачай себя,</span></span>
              <span className="lp-line"><span>как героя</span></span>
            </h1>
            <div className="lp-actions lp-fade">
              <button type="button" className="lp-btn" onClick={onSignup}>Начать бесплатно</button>
              <button type="button" className="lp-link" onClick={onDemo}>Попробовать без регистрации</button>
            </div>
            <p className="lp-note lp-fade">Без карты и пробного периода. Гостевой прогресс потом переносится в аккаунт.</p>
          </div>
        </div>
      </header>

      <main>
        {/* ---------- Телефон в руке ---------- */}
        <section className="lp-pocket" aria-labelledby="pocket-h">
          <div className="lp-pocket-in">
            <div>
              <h2 id="pocket-h" className="lp-xl" data-r>Весь рост в кармане</h2>
              <div className="lp-pocket-text">
              <p className="lp-pocket-copy" data-r style={{ '--d': 1 }}>
                Отметил дело, и опыт сразу падает в уровень и в нужную характеристику. Всё остальное подстраивается под тебя.
              </p>
              <ul className="lp-pocket-list" data-r style={{ '--d': 2 }}>
                <li>Задачи, привычки и большие цели</li>
                <li>Уровень и четыре характеристики</li>
                <li>Серия дней и заморозка</li>
                <li>Работает на телефоне, как приложение</li>
              </ul>
              </div>
            </div>
            <HandPhone />
          </div>
        </section>

        {/* ---------- Напиши дело ---------- */}
        <DeedLab />

        {/* ---------- Возможности ---------- */}
        <section id="features" className="lp-feat" aria-labelledby="feat-h">
          <div className="lp-mosaic">
            <div className="lp-mt lp-mt--head" data-r><h2 id="feat-h">Чтобы не сдуться</h2></div>
            <div className="lp-mt lp-mt--pic" data-r style={{ '--d': 1 }}><FocusRing size={320} /></div>
            <div className="lp-mt lp-mt--fig" data-r style={{ '--d': 2 }}>
              <p className="lp-fig">+5</p>
              <p className="lp-figcap">XP за каждые 5 минут фокуса</p>
            </div>
            <div className="lp-mt lp-mt--list" data-r style={{ '--d': 3 }}>
              <h3 className="lp-s" style={{ fontWeight: 700, marginBottom: 8 }}>Лига недели</h3>
              <ol className="lp-league">
                {LEAGUE.map((r) => (
                  <li key={r.name} className={r.me ? 'me' : ''}><img src={r.avatar} alt="" loading="lazy" />{r.name}<b>{r.xp}</b></li>
                ))}
              </ol>
            </div>
            <div className="lp-mt lp-mt--wide" data-r style={{ '--d': 2 }}>
              <p className="lp-mt-sent">Наставник дробит большое дело на шаги.</p>
              <Mascot mood="hint" className="w-28 h-28" />
            </div>
            <div className="lp-mt lp-mt--a" data-r style={{ '--d': 3 }}>
              <p className="lp-mt-sent">Три квеста дня и бонус за все три.</p>
              <img className="lp-mt-pic" src="/icon/avatar-panda.webp" alt="" loading="lazy" />
            </div>
            <div className="lp-mt lp-mt--b" data-r style={{ '--d': 4 }}>
              <p className="lp-mt-sent">Дуэли и отряды с друзьями.</p>
              <span className="lp-mt-faces">{['dino', 'octo', 'frog', 'monkey'].map((a) => <img key={a} src={`/icon/avatar-${a}.webp`} alt="" loading="lazy" />)}</span>
            </div>
          </div>
        </section>

        {/* ---------- Одна цифра ---------- */}
        <section className="lp-one" aria-labelledby="one-h">
          <h2 id="one-h" data-r>Серии хватает одного дела</h2>
          <div className="lp-one-fig" data-r style={{ '--d': 1 }}>
            <p className="lp-one-num">1<sup>в день</sup></p>
            <p className="lp-one-cap">Сделал одно дело, и день засчитан, огонь серии растёт. Пропустил день? Раз в неделю его спасает заморозка.</p>
          </div>
          <div className="lp-week" data-r style={{ '--d': 2 }} aria-hidden="true"><StreakRow size={44} /></div>
        </section>

        {/* ---------- Темы ---------- */}
        <ThemeLab />

        {/* ---------- Финал ---------- */}
        <section className="lp-cta" aria-labelledby="cta-h">
          <h2 id="cta-h" className="lp-xl" data-r>Первый уровень уже сегодня</h2>
          <div className="lp-cta-row" data-r style={{ '--d': 1 }}>
            <p>Регистрация занимает минуту. Гир, твой проводник, покажет, что к чему.</p>
            <button type="button" className="lp-btn" onClick={onSignup}>Создать аккаунт</button>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-blocks" aria-label="Winfinity" role="img" data-r>
          {WORD.map(([ch, bg, h, ink], i) => (
            <span key={i} className="lp-block" style={{ background: bg, color: ink || '#0b0b0c', height: `${h}%`, '--d': i * 0.5 }} aria-hidden="true">{ch}</span>
          ))}
        </div>
        <div className="lp-foot-cols">
          <div>
            <h3>Продукт</h3>
            <ul><li><a href="#features">Возможности</a></li><li><a href="#themes">Темы</a></li><li><button type="button" onClick={onDemo}>Попробовать демо</button></li></ul>
          </div>
          <div>
            <h3>Аккаунт</h3>
            <ul><li><button type="button" onClick={onSignin}>Войти</button></li><li><button type="button" onClick={onSignup}>Регистрация</button></li></ul>
          </div>
          <div>
            <h3>Документы</h3>
            <ul><li><a href="/privacy">Политика конфиденциальности</a></li></ul>
          </div>
          <div>
            <h3>Для кого</h3>
            <p>Для тех, кто после работы залипает в ленту и хочет снова расти.</p>
          </div>
        </div>
        <div className="lp-foot-last">
          <span>© {new Date().getFullYear()} Winfinity</span>
          <a className="lp-link" href="#top" onClick={(e) => { e.preventDefault(); root.current?.scrollIntoView({ behavior: 'smooth' }); }}>Наверх</a>
        </div>
      </footer>
    </div>
  );
}
