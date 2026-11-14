import { useEffect, useState } from 'react';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { DEFAULT_BACKGROUND_BLUR, DEFAULT_DARK_BACKGROUND } from '../store/useAppStore';
import Mascot from './onboarding/Mascot';
import {
  IconCheck, IconFlame, IconTimer, IconTrophy, IconChat, IconHealth, IconStrength, IconMind, IconSuccess,
  IconFriends, IconSnowflake, IconTarget,
} from './Icons';

const GLASS = 'rounded-3xl border border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.08)] backdrop-blur-xl';
const glassStyle = { background: 'rgb(var(--white) / 0.72)' };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Тикает раз в ms, пока вкладка видна и человек не просил меньше движения.
function useTick(ms) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') setN((v) => v + 1); }, ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}

// Приветственная страница до входа: что это, как работает, почему стоит попробовать.
// Вместо скриншотов — живые карточки с настоящими механиками приложения.
export default function Landing({ onSignup, onSignin, onDemo }) {
  const theme = useResolvedTheme();
  const bg = theme === 'dark' ? DEFAULT_DARK_BACKGROUND : DEFAULT_BACKGROUND_BLUR;

  return (
    <div className="min-h-screen relative overflow-x-hidden text-gray-800">
      <div className="fixed inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${bg})` }} aria-hidden="true" />
      <div className="fixed inset-0 bg-gray-50/55" aria-hidden="true" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
        <header className="flex items-center justify-between py-5">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-full border border-white/60 backdrop-blur-md" style={glassStyle}>
            <img src="/icon/logo-mark.png" alt="" className="h-5 w-auto" draggable="false" />
            <span className="text-sm font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
          </div>
          <button type="button" onClick={onSignin}
            className="px-4 py-2 rounded-full text-sm font-semibold text-gray-700 border border-white/60 backdrop-blur-md hover:text-gray-900" style={glassStyle}>
            Войти
          </button>
        </header>

        {/* Первый экран: обещание слева, живая карточка справа */}
        <section className="grid lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-12 items-center pt-6 pb-16 lg:pt-12 lg:pb-24">
          <div>
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold text-brand-700 bg-brand-100/80">
              <IconTarget className="w-3.5 h-3.5" />Трекер дел, который играет на твоей стороне
            </p>
            <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] text-gray-900">
              Прокачивай себя,<br />как героя в игре
            </h1>
            <p className="mt-5 text-base sm:text-lg text-gray-600 max-w-xl">
              Каждое сделанное дело даёт опыт. Растут уровень и четыре характеристики: здоровье, сила, разум и успех.
              Серия дней, фокус-таймер и друзья не дают сдуться после работы.
            </p>
            <StatChips />
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={onSignup}
                className="px-6 py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-lg shadow-brand-600/25 transition-colors">
                Начать бесплатно
              </button>
              <button type="button" onClick={onDemo}
                className="px-6 py-3.5 rounded-2xl font-semibold text-gray-700 border border-white/60 hover:text-gray-900 transition-colors" style={glassStyle}>
                Попробовать без регистрации
              </button>
            </div>
            <p className="mt-3 text-xs text-gray-500">Без карты и пробного периода. Гостевой прогресс потом переносится в аккаунт.</p>
          </div>
          <PhoneFrame bg={bg}><DemoCard /></PhoneFrame>
        </section>

        {/* Фишки: разные по размеру живые карточки */}
        <section aria-labelledby="features" className="pb-16 lg:pb-24">
          <h2 id="features" className="text-2xl sm:text-3xl font-bold text-gray-900">Всё, чтобы не бросить через неделю</h2>
          <p className="mt-2 text-gray-600 max-w-2xl">Обычные списки дел забрасывают, потому что прогресса не видно. Здесь он виден каждый день.</p>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-6 gap-4">
            <StreakCard className="md:col-span-3" />
            <FocusCard className="md:col-span-3" />
            <LeagueCard className="md:col-span-2" />
            <MentorCard className="md:col-span-2" />
            <QuestsCard className="md:col-span-2" />
          </div>
        </section>

        {/* Как это работает */}
        <section aria-labelledby="how" className="pb-16 lg:pb-24">
          <h2 id="how" className="text-2xl sm:text-3xl font-bold text-gray-900">Как это работает</h2>
          <ol className="mt-8 grid md:grid-cols-3 gap-4">
            {[
              ['Запиши дела', 'Задачи, привычки и большие цели. Для каждой выбираешь размер: маленькая, обычная или большая.'],
              ['Делай и получай опыт', 'Отметил дело, и опыт капает в уровень и характеристику. Пропустил привычку, и опыт тает.'],
              ['Расти с друзьями', 'Дуэли недели, испытания, парный квест, отряды и лиги. Вдвоём держать серию проще.'],
            ].map(([title, text], i) => (
              <li key={title} className={`${GLASS} p-6`} style={glassStyle}>
                <span className="w-9 h-9 rounded-xl bg-brand-500 text-white font-bold flex items-center justify-center tabular-nums">{i + 1}</span>
                <h3 className="mt-4 font-semibold text-gray-900">{title}</h3>
                <p className="mt-1.5 text-sm text-gray-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Финальный призыв */}
        <section className={`${GLASS} p-8 sm:p-12 mb-10 flex flex-col md:flex-row items-center gap-8`} style={glassStyle}>
          <Mascot mood="happy" className="w-28 h-28 flex-shrink-0" />
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Первый уровень — через пару дел</h2>
            <p className="mt-2 text-gray-600">Гир, твой проводник, покажет, что к чему. Это займёт минуту.</p>
          </div>
          <div className="flex flex-col gap-2 w-full md:w-auto">
            <button type="button" onClick={onSignup}
              className="px-6 py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-lg shadow-brand-600/25 transition-colors">
              Создать аккаунт
            </button>
            <button type="button" onClick={onSignin} className="text-sm font-medium text-gray-600 hover:text-gray-900 py-1">
              У меня уже есть аккаунт
            </button>
          </div>
        </section>

        <footer className="pb-8 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
          <span>© {new Date().getFullYear()} Winfinity</span>
          <a href="/privacy" className="hover:text-gray-800">Политика конфиденциальности</a>
        </footer>
      </div>
    </div>
  );
}

// ---------- Четыре характеристики с подсказками (наведи или нажми) ----------

const STAT_HINTS = {
  health: { tip: 'Сон, спорт, вода, прогулки', hover: 'group-hover:text-rose-500 group-focus-within:text-rose-500' },
  strength: { tip: 'Тренировки и нагрузка', hover: 'group-hover:text-amber-500 group-focus-within:text-amber-500' },
  mind: { tip: 'Чтение, учёба, английский', hover: 'group-hover:text-sky-500 group-focus-within:text-sky-500' },
  success: { tip: 'Работа, проекты, деньги', hover: 'group-hover:text-emerald-500 group-focus-within:text-emerald-500' },
};

function StatChips() {
  return (
    <ul className="mt-6 flex items-center gap-3" aria-label="Характеристики героя">
      {STATS.map(({ id, name, icon }) => {
        const Glyph = icon;
        const { tip, hover } = STAT_HINTS[id];
        return (
          <li key={id} className="group relative">
            <span tabIndex={0} aria-label={`${name}: ${tip}`}
              className={`w-12 h-12 rounded-full flex items-center justify-center text-gray-600 border border-white/60 backdrop-blur-md shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_30px_rgba(0,0,0,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${hover}`}
              style={glassStyle}>
              <Glyph className="w-6 h-6" />
            </span>
            <span role="tooltip" aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-full -translate-x-1/2 mb-1 w-max max-w-[11rem] px-3 py-2 rounded-xl bg-[#111318] text-white text-xs leading-snug text-center opacity-0 invisible transition-all duration-300 group-hover:opacity-100 group-hover:visible group-hover:mb-3 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:mb-3">
              <b className="block font-semibold">{name}</b>{tip}
              <span className="absolute left-1/2 top-full -translate-x-1/2 border-[6px] border-transparent border-t-[#111318]" />
            </span>
          </li>
        );
      })}
      <li className="text-xs text-gray-500 max-w-[8rem] leading-snug">Наведи или нажми: что качает каждая</li>
    </ul>
  );
}

// ---------- Телефон-рамка: живое демо выглядит как экран приложения ----------

function PhoneFrame({ bg, children }) {
  return (
    <div className="neu-skip relative mx-auto w-full max-w-[370px]">
      {/* боковые кнопки */}
      <span className="absolute -left-[3px] top-28 w-[3px] h-8 rounded-l-md bg-[#1b1e25]" aria-hidden="true" />
      <span className="absolute -left-[3px] top-40 w-[3px] h-14 rounded-l-md bg-[#1b1e25]" aria-hidden="true" />
      <span className="absolute -right-[3px] top-36 w-[3px] h-20 rounded-r-md bg-[#1b1e25]" aria-hidden="true" />
      <div className="rounded-[48px] bg-[#0f1115] p-[10px] shadow-[0_30px_60px_-20px_rgba(15,17,21,0.45),0_0_0_1.5px_rgba(255,255,255,0.16)]">
        <div className="relative rounded-[38px] overflow-hidden bg-cover bg-center" style={{ backgroundImage: `url(${bg})` }}>
          <div className="absolute inset-0 bg-gray-50/45" aria-hidden="true" />
          <div className="relative flex items-center justify-between px-7 pt-3 pb-1 text-[12px] font-semibold text-gray-800 tabular-nums" aria-hidden="true">
            <span>9:41</span>
            <span className="absolute left-1/2 top-2.5 -translate-x-1/2 w-24 h-7 rounded-full bg-[#0f1115]" />
            <span className="flex items-center gap-1">
              <span className="flex items-end gap-[2px]">{[5, 7, 9, 11].map((h) => <span key={h} className="w-[3px] rounded-sm bg-current" style={{ height: h }} />)}</span>
              <span className="ml-1 w-6 h-3 rounded-[4px] border border-current p-[1.5px]"><span className="block h-full w-3/4 rounded-[2px] bg-current" /></span>
            </span>
          </div>
          <div className="relative px-3 pt-3 pb-5">{children}</div>
          <span className="relative block mx-auto mb-2 w-28 h-1 rounded-full bg-gray-800/70" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

// ---------- Живая карточка первого экрана: отметь дела и посмотри, как растёт уровень ----------

const DEMO_TASKS = [
  { id: 1, title: 'Зарядка 10 минут', xp: 10, stat: 'health' },
  { id: 2, title: 'Тренировка в зале', xp: 40, stat: 'strength' },
  { id: 3, title: 'Прочитать 20 страниц', xp: 20, stat: 'mind' },
  { id: 4, title: 'Доделать проект', xp: 40, stat: 'success' },
];
const STATS = [
  { id: 'health', name: 'Здоровье', icon: IconHealth, bar: 'bg-rose-400' },
  { id: 'strength', name: 'Сила', icon: IconStrength, bar: 'bg-amber-400' },
  { id: 'mind', name: 'Разум', icon: IconMind, bar: 'bg-sky-400' },
  { id: 'success', name: 'Успех', icon: IconSuccess, bar: 'bg-emerald-400' },
];
const StatGlyph = ({ icon }) => { const Glyph = icon; return <Glyph className="w-3.5 h-3.5" />; };
const LEVEL_XP = 100;
const START_XP = 30;

function DemoCard() {
  const [done, setDone] = useState(() => new Set());
  const [pop, setPop] = useState(null); // { id, xp, key }
  const xp = START_XP + DEMO_TASKS.filter((t) => done.has(t.id)).reduce((s, t) => s + t.xp, 0);
  const level = 1 + Math.floor(xp / LEVEL_XP);
  const inLevel = xp % LEVEL_XP;
  const leveled = level > 1;

  const toggle = (t) => {
    const next = new Set(done);
    if (next.has(t.id)) next.delete(t.id);
    else {
      next.add(t.id);
      setPop((prev) => ({ id: t.id, xp: t.xp, key: (prev?.key ?? 0) + 1 }));
    }
    setDone(next);
  };

  const statValue = (id) => 8 + DEMO_TASKS.filter((t) => t.stat === id && done.has(t.id)).reduce((s, t) => s + t.xp / 2, 0);

  return (
    <div className={`${GLASS} p-5 sm:p-6`} style={glassStyle}>
      <div className="flex items-center gap-4">
        <div className="relative">
          <span key={level} className={`w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-white flex flex-col items-center justify-center shadow ${leveled ? 'animate-levelup-pop' : ''}`}>
            <span className="text-[9px] font-semibold uppercase opacity-80 leading-none">ур.</span>
            <span className="text-xl font-extrabold leading-none tabular-nums">{level}</span>
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-800">{leveled ? 'Новый уровень! Так это и работает' : 'Отметь пару дел и посмотри'}</p>
          <div className="mt-2 h-2.5 rounded-full bg-gray-200/70 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={LEVEL_XP} aria-valuenow={inLevel} aria-label="Опыт до уровня">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-[width] duration-700 ease-out" style={{ width: `${inLevel}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-gray-500 tabular-nums">{inLevel} / {LEVEL_XP} XP до уровня {level + 1}</p>
        </div>
      </div>

      <ul className="mt-5 space-y-2">
        {DEMO_TASKS.map((t) => {
          const on = done.has(t.id);
          return (
            <li key={t.id} className="relative">
              <button type="button" onClick={() => toggle(t)} aria-pressed={on}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl border text-left transition-colors ${on ? 'bg-brand-50/80 border-brand-200' : 'bg-white/70 border-gray-200/70 hover:border-brand-300'}`}>
                <span className={`w-6 h-6 rounded-lg flex items-center justify-center border-2 transition-colors ${on ? 'bg-brand-500 border-brand-500 text-white' : 'border-gray-300'}`}>
                  {on && <IconCheck className="w-4 h-4" />}
                </span>
                <span className={`flex-1 text-sm ${on ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{t.title}</span>
                <span className="text-xs font-bold text-amber-600 tabular-nums">+{t.xp} XP</span>
              </button>
              {pop?.id === t.id && (
                <span key={pop.key} className="absolute right-6 top-1 text-sm font-extrabold text-amber-500 pointer-events-none animate-boss-dmg">+{pop.xp}</span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {STATS.map(({ id, name, icon, bar }) => (
          <div key={id}>
            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <StatGlyph icon={icon} />{name}
              <span className="ml-auto tabular-nums text-gray-500">{statValue(id)}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-gray-200/70 overflow-hidden">
              <div className={`h-full rounded-full ${bar} transition-[width] duration-700`} style={{ width: `${statValue(id)}%` }} />
            </div>
          </div>
        ))}
      </div>
      {done.size > 0 && (
        <button type="button" onClick={() => { setDone(new Set()); setPop(null); }} className="mt-4 text-xs font-medium text-gray-500 hover:text-gray-800">
          Сбросить и попробовать ещё раз
        </button>
      )}
    </div>
  );
}

// ---------- Карточки фишек ----------

function Feature({ className = '', icon, tone, title, text, children }) {
  const Glyph = icon;
  return (
    <article className={`${GLASS} p-6 flex flex-col ${className}`} style={glassStyle}>
      <div className="flex items-center gap-2.5">
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${tone}`}><Glyph className="w-5 h-5" /></span>
        <h3 className="font-semibold text-gray-900">{title}</h3>
      </div>
      <p className="mt-2 text-sm text-gray-600">{text}</p>
      <div className="mt-5 flex-1 flex flex-col justify-end">{children}</div>
    </article>
  );
}

const WEEK = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

function StreakCard({ className }) {
  const tick = useTick(900);
  const lit = reducedMotion() ? 7 : (tick % 9) + 1; // дни загораются по одному, потом заново
  const shown = Math.min(lit, 7);
  return (
    <Feature className={className} icon={IconFlame} tone="bg-orange-100 text-orange-600" title="Серия дней"
      text="Сделал хотя бы одно дело — день засчитан. Пламя растёт с серией, а заморозка раз в неделю спасает пропуск.">
      <div className="flex items-end justify-between gap-1.5">
        {WEEK.map((d, i) => {
          const on = i < shown;
          const frozen = i === 3 && on;
          return (
            <div key={d} className="flex-1 flex flex-col items-center gap-1.5">
              <span className={`w-full aspect-square max-w-[3rem] rounded-2xl flex items-center justify-center transition-all duration-300 ${
                frozen ? 'bg-sky-100 text-sky-500' : on ? 'bg-orange-500 text-white scale-100' : 'bg-gray-200/70 text-gray-400 scale-90'
              }`}>
                {frozen ? <IconSnowflake className="w-5 h-5" /> : <IconFlame className="w-5 h-5" />}
              </span>
              <span className="text-[11px] text-gray-500">{d}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-sm font-semibold text-orange-600 tabular-nums">{shown} {shown === 1 ? 'день' : shown < 5 ? 'дня' : 'дней'} подряд</p>
    </Feature>
  );
}

function FocusCard({ className }) {
  const tick = useTick(1000);
  const total = 25 * 60;
  const left = total - ((7 * 60 + 12 + tick) % total);
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const r = 44;
  const circ = 2 * Math.PI * r;
  return (
    <Feature className={className} icon={IconTimer} tone="bg-brand-100 text-brand-700" title="Фокус-таймер"
      text="Помодоро или глубокая работа 90/20. Каждые 5 минут фокуса дают опыт, а перерыв напоминает встать и отдохнуть от экрана.">
      <div className="flex items-center gap-6">
        <div className="relative w-28 h-28 flex-shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" className="stroke-gray-200/70" />
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className="stroke-brand-500 transition-[stroke-dashoffset] duration-1000 ease-linear"
              strokeDasharray={circ} strokeDashoffset={circ * (left / total)} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xl font-bold text-gray-800 tabular-nums">{mm}:{ss}</span>
        </div>
        <ul className="text-sm text-gray-600 space-y-1.5">
          <li><b className="text-gray-800">25 / 5</b> — классика</li>
          <li><b className="text-gray-800">90 / 20</b> — глубокая работа</li>
          <li>Фоновый дождь или шум</li>
        </ul>
      </div>
    </Feature>
  );
}

const BOARD = [
  { name: 'Аня', xp: 410, avatar: '/icon/avatar-fox.webp' },
  { name: 'Ты', xp: 0, me: true, avatar: '/icon/avatar-axolotl.webp' },
  { name: 'Максим', xp: 300, avatar: '/icon/avatar-lion.webp' },
  { name: 'Оля', xp: 240, avatar: '/icon/avatar-owl.webp' },
];

function LeagueCard({ className }) {
  const tick = useTick(1400);
  const myXp = reducedMotion() ? 360 : 180 + ((tick * 60) % 300); // ты догоняешь
  const rows = BOARD.map((r) => (r.me ? { ...r, xp: myXp } : r)).sort((a, b) => b.xp - a.xp);
  return (
    <Feature className={className} icon={IconTrophy} tone="bg-amber-100 text-amber-700" title="Друзья и лиги"
      text="Лига недели, дуэли, испытания и отряды. Друзья видят цифры, а не твои задачи.">
      <ol className="space-y-1">
        {rows.map((r, i) => (
          <li key={r.name} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${r.me ? 'bg-brand-500/10 font-semibold text-gray-900' : 'text-gray-700'}`}>
            <span className="w-4 text-xs text-gray-500 tabular-nums">{i + 1}</span>
            <img src={r.avatar} alt="" className="w-6 h-6 rounded-full object-cover" loading="lazy" />
            <span className="flex-1">{r.name}</span>
            <span className="tabular-nums">{r.xp} XP</span>
          </li>
        ))}
      </ol>
    </Feature>
  );
}

const CHAT = [
  { me: true, text: 'После работы нет сил, залипаю в ютуб' },
  { me: false, text: 'Давай одно маленькое дело на 10 минут прямо сейчас. Какое проще всего?' },
];

function MentorCard({ className }) {
  const tick = useTick(1600);
  const step = reducedMotion() ? 3 : tick % 5; // 0 — пусто, 1 — вопрос, 2 — печатает, 3+ — ответ
  return (
    <Feature className={className} icon={IconChat} tone="bg-sky-100 text-sky-700" title="Наставник"
      text="ИИ-наставник разбивает большое на маленькие шаги и помогает не сдуться.">
      <div className="space-y-2 min-h-[7.5rem]">
        {step >= 1 && <p className="ml-auto w-fit max-w-[85%] px-3 py-2 rounded-2xl rounded-br-md bg-brand-500 text-white text-sm">{CHAT[0].text}</p>}
        {step === 2 && (
          <p className="w-fit px-3 py-2.5 rounded-2xl rounded-bl-md bg-gray-100 flex gap-1" aria-label="Печатает">
            {[0, 1, 2].map((i) => <span key={i} className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />)}
          </p>
        )}
        {step >= 3 && <p className="w-fit max-w-[85%] px-3 py-2 rounded-2xl rounded-bl-md bg-gray-100 text-gray-800 text-sm">{CHAT[1].text}</p>}
      </div>
    </Feature>
  );
}

const QUESTS = ['Сделай 3 дела', '15 минут фокуса', 'Отметь настроение'];

function QuestsCard({ className }) {
  const [done, setDone] = useState(() => new Set([0]));
  const all = done.size === QUESTS.length;
  const toggle = (i) => setDone((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });
  return (
    <Feature className={className} icon={IconFriends} tone="bg-emerald-100 text-emerald-700" title="Квесты дня"
      text="Три маленьких задания каждый день. Закрыл все — бонус сверху.">
      <ul className="space-y-1.5">
        {QUESTS.map((q, i) => (
          <li key={q}>
            <button type="button" onClick={() => toggle(i)} aria-pressed={done.has(i)}
              className="w-full flex items-center gap-2.5 text-sm text-left">
              <span className={`w-5 h-5 rounded-md flex items-center justify-center border-2 transition-colors ${done.has(i) ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300'}`}>
                {done.has(i) && <IconCheck className="w-3.5 h-3.5" />}
              </span>
              <span className={done.has(i) ? 'text-gray-400 line-through' : 'text-gray-700'}>{q}</span>
              <span className="ml-auto text-xs font-bold text-amber-600">+15</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={`mt-3 text-sm font-semibold transition-colors ${all ? 'text-emerald-600' : 'text-gray-400'}`}>
        {all ? 'Все квесты закрыты: +25 XP бонус' : 'Закрой все три — получишь бонус'}
      </p>
    </Feature>
  );
}
