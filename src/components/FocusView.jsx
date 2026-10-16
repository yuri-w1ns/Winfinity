import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePomodoroStore, WORK_PRESETS, BREAK_PRESETS } from '../store/usePomodoroStore';
import { useAppStore } from '../store/useAppStore';
import { useNow } from '../hooks/useNow';
import { formatTimer, askNotificationPermission } from '../lib/focusAlerts';
import { isFocus, withTodayState } from '../lib/completions';
import { localDay, focusXP, FOCUS_STAT_BONUS, FOCUS_DEFAULT_STAT, FOCUS_DAILY_CAP_MINUTES } from '../lib/gameRules';
import { plural } from '../lib/plural';

const STAT_LABELS = { health: '❤️ Здоровье', strength: '💪 Сила', mind: '🧠 Разум', success: '🌟 Успех' };

const RADIUS = 110;
const CIRCLE = 2 * Math.PI * RADIUS;

const cardStyle = { background: 'rgba(255, 255, 255, 0.7)' };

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
            current === v ? 'bg-purple-600 text-white shadow' : 'bg-white/70 text-gray-600 hover:bg-white'
          }`}
        >
          {v} {suffix}
        </button>
      ))}
    </div>
  );
}

// Экран «Фокус»: таймер помодоро. Сам отсчёт и награду ведёт usePomodoroTicker
// (работает на любой странице), здесь только отображение и кнопки.
export default function FocusView() {
  const timer = usePomodoroStore(useShallow((s) => ({
    phase: s.phase, status: s.status, endsAt: s.endsAt, remainingMs: s.remainingMs,
    workMinutes: s.workMinutes, breakMinutes: s.breakMinutes, itemId: s.itemId,
  })));
  const actions = usePomodoroStore(useShallow((s) => ({
    start: s.start, pause: s.pause, reset: s.reset, skip: s.skip,
    setWorkMinutes: s.setWorkMinutes, setBreakMinutes: s.setBreakMinutes, setItemId: s.setItemId,
    remaining: s.remaining,
  })));
  const { tasks, goals, plans, completions } = useAppStore(useShallow((s) => ({
    tasks: s.tasks, goals: s.goals, plans: s.plans, completions: s.completions,
  })));

  const now = useNow(1000, timer.status === 'running');
  const remaining = actions.remaining(now);
  const total = (timer.phase === 'work' ? timer.workMinutes : timer.breakMinutes) * 60 * 1000;
  const progress = total ? 1 - remaining / total : 0;
  const isWork = timer.phase === 'work';
  const idle = timer.status === 'idle';

  // К чему можно привязать фокус: всё, что ещё не выполнено (привычки — на сегодня).
  const openItems = useMemo(
    () => [...tasks, ...goals, ...plans]
      .map((i) => withTodayState(i, completions))
      .filter((i) => !i.completed),
    [tasks, goals, plans, completions],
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
    actions.start();
  };

  const statType = selected?.statType ?? FOCUS_DEFAULT_STAT;
  const ringColor = isWork ? '#9333ea' : '#10b981';

  return (
    // Две карточки, как в календаре: слева таймер, справа настройки и сессии за день.
    <div className="flex-1 h-full overflow-y-auto p-3 sm:p-6 custom-scrollbar">
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 w-full max-w-5xl mx-auto min-h-full">
        <section className="flex-1 p-4 sm:p-8 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)] flex flex-col items-center justify-center" style={cardStyle}>
          {/* Фаза */}
          <div className="flex gap-2 mb-4 text-sm font-semibold">
            <span className={`px-3 py-1 rounded-full ${isWork ? 'bg-purple-100 text-purple-700' : 'text-gray-400'}`}>Фокус</span>
            <span className={`px-3 py-1 rounded-full ${!isWork ? 'bg-emerald-100 text-emerald-700' : 'text-gray-400'}`}>Перерыв</span>
          </div>

          {/* Круговой таймер */}
          <div className="relative w-60 h-60 sm:w-64 sm:h-64">
            <svg viewBox="0 0 260 260" className="w-full h-full -rotate-90">
              <circle cx="130" cy="130" r={RADIUS} fill="none" stroke="rgba(0,0,0,0.07)" strokeWidth="14" />
              <circle
                cx="130" cy="130" r={RADIUS} fill="none" stroke={ringColor} strokeWidth="14" strokeLinecap="round"
                strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - progress)}
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl sm:text-6xl font-bold text-gray-800 tabular-nums" aria-live="polite">{formatTimer(remaining)}</span>
              <span className="text-xs text-gray-500 mt-1">
                {timer.status === 'paused' ? 'на паузе' : isWork ? 'фокус' : 'отдых'}
              </span>
            </div>
          </div>

          {/* Кнопки */}
          <div className="flex items-center gap-3 mt-5">
            {timer.status === 'running' ? (
              <button type="button" onClick={() => actions.pause()} className="px-8 py-3 rounded-2xl bg-gray-800 text-white font-semibold shadow-lg hover:bg-gray-700 active:scale-95 transition-all">
                Пауза
              </button>
            ) : (
              <button type="button" onClick={handleStart} className={`px-8 py-3 rounded-2xl text-white font-semibold shadow-lg active:scale-95 transition-all ${isWork ? 'bg-purple-600 hover:bg-purple-700' : 'bg-emerald-500 hover:bg-emerald-600'}`}>
                {timer.status === 'paused' ? 'Продолжить' : 'Старт'}
              </button>
            )}
            {!idle && (
              <button type="button" onClick={actions.reset} className="px-4 py-3 rounded-2xl bg-white/80 text-gray-600 font-medium hover:bg-white transition-all" title="Начать фазу заново">
                Сброс
              </button>
            )}
            <button type="button" onClick={actions.skip} className="px-4 py-3 rounded-2xl bg-white/80 text-gray-600 font-medium hover:bg-white transition-all" title={isWork ? 'Перейти к перерыву без награды' : 'Пропустить перерыв'}>
              {isWork ? 'К перерыву' : 'Пропустить'}
            </button>
          </div>

          {isWork && (
            <p className="text-xs text-gray-500 mt-3 text-center">
              Награда: <b className="text-blue-600">+{focusXP(timer.workMinutes)} XP</b> и {STAT_LABELS[statType]} +{FOCUS_STAT_BONUS}.
              {' '}Сброс или переход к перерыву — без награды.
            </p>
          )}
        </section>

        <aside className="w-full lg:w-[360px] flex-shrink-0 flex flex-col gap-4">
          {/* Настройки */}
          <section className="p-4 sm:p-6 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)] space-y-4" style={cardStyle}>
            <h3 className="text-sm font-semibold text-gray-700">Настройки</h3>
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-gray-500">Фокус</span>
              <PresetButtons values={WORK_PRESETS} current={timer.workMinutes} disabled={!idle} onPick={actions.setWorkMinutes} suffix="мин" />
            </div>
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-gray-500">Перерыв</span>
              <PresetButtons values={BREAK_PRESETS} current={timer.breakMinutes} disabled={!idle} onPick={actions.setBreakMinutes} suffix="мин" />
            </div>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-gray-500">Над чем работаю</span>
              <select
                value={selected?.id ?? ''}
                onChange={(e) => actions.setItemId(e.target.value || null)}
                className="w-full px-3 py-2 rounded-xl bg-white/80 border border-gray-200 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-300"
              >
                <option value="">Без задачи (качает 🧠 Разум)</option>
                {openItems.map((i) => (
                  <option key={i.id} value={i.id}>{i.icon ? `${i.icon} ` : ''}{i.title}</option>
                ))}
              </select>
            </label>
          </section>

          {/* Сегодня */}
          <section className="flex-1 p-4 sm:p-6 rounded-3xl border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)]" style={cardStyle}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-700">Сегодня</h3>
              <span className="text-xs text-gray-500">
                {todaySessions.length} {plural(todaySessions.length, 'сессия', 'сессии', 'сессий')} · {todayMinutes} мин
                {todayMinutes >= FOCUS_DAILY_CAP_MINUTES && ' · дневной лимит XP'}
              </span>
            </div>
            {todaySessions.length === 0 ? (
              <p className="text-sm text-gray-400">Пока ни одной сессии. Один помидор — и день уже не пустой.</p>
            ) : (
              <ul className="space-y-1.5">
                {todaySessions.map((c) => (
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
          </section>
        </aside>
      </div>
    </div>
  );
}
