import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePomodoroStore, WORK_PRESETS, BREAK_PRESETS, DEEP_WORK } from '../store/usePomodoroStore';
import { useAppStore } from '../store/useAppStore';
import { useNow } from '../hooks/useNow';
import { formatTimer, askNotificationPermission } from '../lib/focusAlerts';
import { isFocus, withTodayState } from '../lib/completions';
import {
  localDay, focusXP, FOCUS_STAT_BONUS, FOCUS_DEFAULT_STAT, FOCUS_DAILY_CAP_MINUTES, FOCUS_MIN_MINUTES, FOCUS_MAX_MINUTES,
} from '../lib/gameRules';
import Modal from './ui/Modal';
import { plural } from '../lib/plural';
import { STAT_LABELS } from '../data/stats';
import Select from './ui/Select';
import { useAmbientStore } from '../store/useAmbientStore';
import { AMBIENT_SOUNDS } from '../data/ambient';


const RADIUS = 110;
const CIRCLE = 2 * Math.PI * RADIUS;

const cardStyle = { background: 'rgb(var(--white) / 0.7)' };

function PresetButtons({ values, current, disabled, onPick, suffix }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          disabled={disabled}
          onClick={() => onPick(v)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
            current === v ? 'bg-brand-600 text-white shadow' : 'bg-white/70 text-gray-600 hover:bg-white'
          }`}
        >
          {v} {suffix}
        </button>
      ))}
    </div>
  );
}

// Совет про глубокую работу: одна строка, подробности по нажатию. Кнопка ставит 90/20.
function DeepWorkTip({ timer, actions, idle }) {
  const [open, setOpen] = useState(false);
  const active = timer.workMinutes === DEEP_WORK.work && timer.breakMinutes === DEEP_WORK.break;
  return (
    <div className="text-xs text-gray-500 leading-snug">
      <p>
        <span aria-hidden="true">💡 </span>
        Глубокая работа: {DEEP_WORK.work} минут фокуса, потом {DEEP_WORK.break} минут отдыха.{' '}
        <button type="button" onClick={() => setOpen((v) => !v)} className="font-medium text-brand-700 hover:underline">
          {open ? 'Скрыть' : 'Как?'}
        </button>
        {!active && (
          <>
            {' · '}
            <button type="button" disabled={!idle}
              onClick={() => { actions.setWorkMinutes(DEEP_WORK.work); actions.setBreakMinutes(DEEP_WORK.break); }}
              className="font-medium text-brand-700 hover:underline disabled:opacity-40 disabled:no-underline">
              Включить {DEEP_WORK.work}/{DEEP_WORK.break}
            </button>
          </>
        )}
      </p>
      {open && (
        <ul className="mt-1.5 space-y-1 list-disc pl-4 animate-fade-in">
          <li>Перед стартом 2–3 минуты смотри на один предмет и собери внимание.</li>
          <li>{DEEP_WORK.work} минут работай без телефона и уведомлений.</li>
          <li>В перерыве встань и походи, выпей воды или чаю. Не в телефоне и не за ноутом.</li>
          <li>Посмотри вдаль: на горы, дома, небо. Так мозг отдыхает быстрее всего.</li>
        </ul>
      )}
    </div>
  );
}

// Шаг изменения длительности по нажатию на время.
const STEP_MINUTES = 5;

const IconPlay = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
);
const IconPause = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>
);
const IconReset = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
);
const IconSkip = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 6.2v11.6a1 1 0 0 0 1.55.83L14 13.6v4.2a1 1 0 0 0 1.55.83l7-5.8a1 1 0 0 0 0-1.66l-7-5.8A1 1 0 0 0 14 6.2v4.2L6.55 5.37A1 1 0 0 0 5 6.2z" transform="scale(0.92) translate(-1 1)" /></svg>
);
const IconDots = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
);

// Фон для фокуса: играет только во время фокуса. Менять можно и на ходу.
function AmbientPicker() {
  const { sound, volume, setSound, setVolume } = useAmbientStore(
    useShallow((s) => ({ sound: s.sound, volume: s.volume, setSound: s.setSound, setVolume: s.setVolume })),
  );
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-gray-500">Фон во время фокуса</span>
      <div className="grid grid-cols-2 gap-1.5">
        {AMBIENT_SOUNDS.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={sound === a.id}
            onClick={() => setSound(a.id)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-left transition-all ${
              sound === a.id ? 'bg-brand-600 text-white shadow' : 'bg-white/70 text-gray-600 hover:bg-white'
            }`}
          >
            <span aria-hidden="true">{a.icon}</span>
            <span className="truncate">{a.name}</span>
          </button>
        ))}
      </div>
      {sound !== 'off' && (
        <label className="flex items-center gap-3 pt-1 text-xs text-gray-500">
          Громкость
          <input
            type="range" min="0" max="1" step="0.05" value={volume}
            onChange={(e) => setVolume(e.target.value)}
            className="flex-1 accent-brand-600"
            aria-label="Громкость фона"
          />
        </label>
      )}
    </div>
  );
}

// Настройки: длительности и задача, над которой идёт фокус.
function SettingsPanel({ timer, actions, idle, openItems, selected }) {
  return (
    <div className="space-y-4">
      <DeepWorkTip timer={timer} actions={actions} idle={idle} />
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-gray-500">Фокус</span>
        <PresetButtons values={WORK_PRESETS} current={timer.workMinutes} disabled={!idle} onPick={actions.setWorkMinutes} suffix="мин" />
      </div>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-gray-500">Перерыв</span>
        <PresetButtons values={BREAK_PRESETS} current={timer.breakMinutes} disabled={!idle} onPick={actions.setBreakMinutes} suffix="мин" />
      </div>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-gray-500">Над чем работаю</span>
        <Select
          ariaLabel="Над чем работаю"
          value={selected?.id ?? ''}
          onChange={(id) => actions.setItemId(id || null)}
          options={[
            { value: '', label: 'Без задачи (качает Разум)', icon: '🧠' },
            ...openItems.map((i) => ({ value: i.id, label: i.title, icon: i.icon || undefined })),
          ]}
          className="px-3 py-2.5 text-sm"
        />
      </div>
      <AmbientPicker />
    </div>
  );
}

// Фокус за последние 7 дней: маленькие столбики, сегодня подсвечен.
const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
function WeekPanel({ completions, today }) {
  const days = useMemo(() => {
    const byDay = new Map();
    completions.forEach((c) => {
      if (isFocus(c)) byDay.set(c.day, (byDay.get(c.day) || 0) + (c.minutes || 0));
    });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = localDay(d);
      return { key, label: WEEKDAYS[d.getDay()], minutes: byDay.get(key) || 0 };
    });
  }, [completions]);
  const max = Math.max(60, ...days.map((d) => d.minutes));
  const total = days.reduce((sum, d) => sum + d.minutes, 0);
  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700">Неделя</h3>
        <span className="text-xs text-gray-500">{total} мин</span>
      </div>
      <div className="flex items-end gap-2 h-24">
        {days.map((d) => (
          <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full" title={`${d.minutes} мин`}>
            <div className="w-full flex-1 flex items-end rounded-lg bg-gray-200/40 overflow-hidden">
              <div
                className={`w-full rounded-lg transition-[height] duration-700 ${d.key === today ? 'bg-brand-500' : 'bg-brand-400/60'}`}
                style={{ height: `${(d.minutes / max) * 100}%` }}
              />
            </div>
            <span className={`text-[10px] ${d.key === today ? 'font-bold text-brand-600' : 'text-gray-400'}`}>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Сессии за сегодня.
function TodayPanel({ sessions, minutes }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-700">Сегодня</h3>
        <span className="text-xs text-gray-500">
          {sessions.length} {plural(sessions.length, 'сессия', 'сессии', 'сессий')} · {minutes} мин
          {minutes >= FOCUS_DAILY_CAP_MINUTES && ' · дневной лимит XP'}
        </span>
      </div>
      {sessions.length === 0 ? (
        <p className="text-sm text-gray-500">Пока ни одной сессии. Один помидор — и день уже не пустой.</p>
      ) : (
        <ul className="space-y-1.5">
          {sessions.map((c) => (
            <li key={c.id} className="flex items-center gap-3 text-sm bg-white/60 rounded-xl px-3 py-2">
              <span className="text-gray-400 tabular-nums">
                {new Date(c.completedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="flex-1 min-w-0 truncate text-gray-700">{c.title || 'Без задачи'}</span>
              <span className="text-gray-500">{c.minutes} мин</span>
              <span className="text-[11px] font-bold text-blue-600">+{c.xp} XP</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Экран «Фокус»: таймер помодоро. Сам отсчёт и награду ведёт usePomodoroTicker
// (работает на любой странице), здесь только отображение и кнопки.
// На телефоне на экране только таймер, а настройки и история — в меню «⋯».
export default function FocusView() {
  const timer = usePomodoroStore(useShallow((s) => ({
    phase: s.phase, status: s.status, endsAt: s.endsAt, remainingMs: s.remainingMs, startedAt: s.startedAt,
    workMinutes: s.workMinutes, breakMinutes: s.breakMinutes, itemId: s.itemId,
  })));
  const actions = usePomodoroStore(useShallow((s) => ({
    start: s.start, pause: s.pause, reset: s.reset, skip: s.skip,
    setWorkMinutes: s.setWorkMinutes, setBreakMinutes: s.setBreakMinutes, setItemId: s.setItemId,
    remaining: s.remaining,
  })));
  const { tasks, goals, completions } = useAppStore(useShallow((s) => ({
    tasks: s.tasks, goals: s.goals, completions: s.completions,
  })));
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTime, setEditingTime] = useState(false);

  // Часто обновляем, чтобы секунды не «перескакивали». И не верим часам старше
  // момента старта: иначе сразу после «Старт» таймер на секунду показывал 25:05.
  const tick = useNow(250, timer.status === 'running');
  const now = Math.max(tick, timer.startedAt ?? 0);
  const remaining = actions.remaining(now);
  const total = (timer.phase === 'work' ? timer.workMinutes : timer.breakMinutes) * 60 * 1000;
  const progress = total ? 1 - remaining / total : 0;
  const isWork = timer.phase === 'work';
  const idle = timer.status === 'idle';
  const canEditTime = idle && isWork;

  // К чему можно привязать фокус: всё, что ещё не выполнено (привычки — на сегодня).
  const openItems = useMemo(
    () => [...tasks, ...goals]
      .map((i) => withTodayState(i, completions))
      .filter((i) => !i.completed),
    [tasks, goals, completions],
  );
  const selected = openItems.find((i) => i.id === timer.itemId) ?? null;

  const today = localDay();
  const todaySessions = useMemo(
    () => completions.filter((c) => isFocus(c) && c.day === today).reverse(),
    [completions, today],
  );
  const todayMinutes = todaySessions.reduce((sum, c) => sum + (c.minutes || 0), 0);

  const handleStart = () => {
    askNotificationPermission();
    setEditingTime(false);
    actions.start();
  };

  const statType = selected?.statType ?? FOCUS_DEFAULT_STAT;
  const ringColor = isWork ? 'rgb(var(--brand-600))' : '#10b981';
  const changeMinutes = (delta) => actions.setWorkMinutes(timer.workMinutes + delta);

  const panels = (
    <>
      <SettingsPanel timer={timer} actions={actions} idle={idle} openItems={openItems} selected={selected} />
      <div className="border-t border-gray-200/70 pt-4">
        <WeekPanel completions={completions} today={today} />
        <TodayPanel sessions={todaySessions} minutes={todayMinutes} />
      </div>
    </>
  );

  return (
    // Две карточки, как в календаре: слева таймер, справа настройки и сессии за день.
    <div className="flex-1 h-full overflow-y-auto lg:overflow-hidden scroll-fade p-3 sm:p-6 custom-scrollbar">
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 w-full max-w-5xl mx-auto min-h-full lg:min-h-0 lg:h-full">
        <section className="relative flex-1 lg:min-h-0 lg:overflow-y-auto no-scrollbar p-4 sm:p-8 [@media(max-height:820px)]:lg:p-5 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)] flex flex-col items-center justify-center" style={cardStyle}>
          {/* Телефон: настройки и история спрятаны в «⋯» */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="lg:hidden absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:bg-white/80 active:scale-95 transition"
            aria-label="Настройки и история фокуса"
          >
            <IconDots className="w-5 h-5" />
          </button>

          {/* Фаза */}
          <div className="flex gap-2 mb-4 text-sm font-semibold">
            <span className={`px-3 py-1 rounded-full ${isWork ? 'bg-brand-100 text-brand-700' : 'text-gray-400'}`}>Фокус</span>
            <span className={`px-3 py-1 rounded-full ${!isWork ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400'}`}>Перерыв</span>
          </div>
          {!isWork && (
            <p className="-mt-2 mb-3 text-xs text-gray-500 text-center max-w-[18rem]">Встань, пройдись, выпей воды и посмотри вдаль. Телефон подождёт.</p>
          )}

          {/* Круговой таймер. Пока не запущен, по нажатию на время его можно поменять. */}
          <div className="relative flex-shrink-0 w-60 h-60 sm:w-64 sm:h-64 [@media(max-height:820px)]:lg:w-52 [@media(max-height:820px)]:lg:h-52">
            <svg viewBox="0 0 260 260" className="w-full h-full -rotate-90">
              {/* Дорожка кольца: видна и на стекле, и в тёмной теме — по ней бежит прогресс */}
              <circle cx="130" cy="130" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="14" className="text-gray-400" />
              <circle
                cx="130" cy="130" r={RADIUS} fill="none" stroke={ringColor} strokeWidth="14" strokeLinecap="round"
                strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - progress)}
                style={{ transition: idle ? 'stroke-dashoffset 0.3s ease' : 'stroke-dashoffset 0.25s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {canEditTime ? (
                <button
                  type="button"
                  onClick={() => setEditingTime((v) => !v)}
                  className="neu-flat text-5xl sm:text-6xl font-bold text-gray-800 tabular-nums rounded-2xl px-2 hover:bg-white/60 transition"
                  aria-label="Изменить длительность фокуса"
                >
                  {formatTimer(remaining)}
                </button>
              ) : (
                <span className="text-5xl sm:text-6xl font-bold text-gray-800 tabular-nums" aria-live="polite">{formatTimer(remaining)}</span>
              )}
              <span className="text-xs text-gray-500 mt-1">
                {timer.status === 'paused' ? 'на паузе' : !isWork ? 'отдых' : canEditTime ? 'нажми, чтобы изменить' : 'фокус'}
              </span>
            </div>
          </div>

          {/* Длительность: больше минут — больше опыта */}
          {canEditTime && editingTime && (
            <div className="flex items-center gap-3 mt-4 animate-fade-in">
              <button type="button" onClick={() => changeMinutes(-STEP_MINUTES)} disabled={timer.workMinutes <= FOCUS_MIN_MINUTES} className="w-11 h-11 rounded-full bg-white/80 text-xl font-bold text-gray-700 disabled:opacity-40 active:scale-95" aria-label="Меньше на 5 минут">−</button>
              <div className="text-center min-w-[96px]">
                <div className="text-lg font-bold text-gray-800">{timer.workMinutes} мин</div>
                <div className="text-xs font-semibold text-blue-600">+{focusXP(timer.workMinutes)} XP</div>
              </div>
              <button type="button" onClick={() => changeMinutes(STEP_MINUTES)} disabled={timer.workMinutes >= FOCUS_MAX_MINUTES} className="w-11 h-11 rounded-full bg-white/80 text-xl font-bold text-gray-700 disabled:opacity-40 active:scale-95" aria-label="Больше на 5 минут">+</button>
            </div>
          )}

          {/* Кнопки: одна главная и две круглые по бокам — в одну строку на любом экране */}
          <div className="flex items-center justify-center gap-4 mt-5">
            <button
              type="button"
              onClick={actions.reset}
              disabled={idle}
              className="w-12 h-12 rounded-full bg-white/80 text-gray-600 flex items-center justify-center hover:bg-white active:scale-95 transition disabled:opacity-0 disabled:pointer-events-none"
              aria-label="Начать заново"
              title="Начать заново (без награды)"
            >
              <IconReset className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={timer.status === 'running' ? () => actions.pause() : handleStart}
              className={`w-36 h-14 rounded-2xl text-white font-semibold shadow-lg active:scale-95 transition flex items-center justify-center gap-2 ${
                timer.status === 'running' ? 'bg-slate-800 hover:bg-slate-700' : isWork ? 'bg-brand-600 hover:bg-brand-700' : 'bg-emerald-500 hover:bg-emerald-600'
              }`}
            >
              {timer.status === 'running' ? <IconPause className="w-5 h-5" /> : <IconPlay className="w-5 h-5" />}
              {timer.status === 'running' ? 'Пауза' : timer.status === 'paused' ? 'Дальше' : 'Старт'}
            </button>
            <button
              type="button"
              onClick={actions.skip}
              className="w-12 h-12 rounded-full bg-white/80 text-gray-600 flex items-center justify-center hover:bg-white active:scale-95 transition"
              aria-label={isWork ? 'Сразу к перерыву' : 'Пропустить перерыв'}
              title={isWork ? 'Сразу к перерыву (без награды)' : 'Пропустить перерыв'}
            >
              <IconSkip className="w-5 h-5" />
            </button>
          </div>

          {isWork && (
            <p className="text-xs text-gray-500 mt-3 text-center">
              Награда: <b className="text-blue-600">+{focusXP(timer.workMinutes)} XP</b> и {STAT_LABELS[statType]} +{FOCUS_STAT_BONUS}.
            </p>
          )}
        </section>

        {/* Десктоп: настройки и история справа */}
        <aside className="hidden lg:flex w-[360px] flex-shrink-0 flex-col gap-4 min-h-0 overflow-y-auto no-scrollbar">
          <section className="flex-shrink-0 p-5 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)] space-y-4" style={cardStyle}>
            <h3 className="text-sm font-semibold text-gray-700">Настройки</h3>
            <SettingsPanel timer={timer} actions={actions} idle={idle} openItems={openItems} selected={selected} />
          </section>
          <section className="flex-shrink-0 p-5 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)]" style={cardStyle}>
            <WeekPanel completions={completions} today={today} />
            <TodayPanel sessions={todaySessions} minutes={todayMinutes} />
          </section>
        </aside>
      </div>

      {menuOpen && (
        <Modal onClose={() => setMenuOpen(false)} label="Настройки фокуса" align="bottom" className="w-full sm:max-w-md max-h-[85dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-4 animate-slide-up">
          <div className="mx-auto -mt-2 mb-1 h-1 w-10 rounded-full bg-gray-300" />
          {panels}
        </Modal>
      )}
    </div>
  );
}
