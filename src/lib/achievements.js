// Достижения «журнала героя».
//
// Всё считается из уже существующих данных (журнал выполнений, настроение, цели),
// поэтому у каждой ступени есть настоящая дата: когда ты на неё вышел.
// В базе храним только id открытых ступеней, чтобы не показывать тост повторно.

import { QUEST_ALL_BONUS_ID, STAT_KEYS, isHabit, isDueOn, addDays } from './gameRules';
import { isDone, isFocus, isActivity } from './completions';
import { calculateLevel } from '../utils/statsCalculator';
import { plural } from './plural';
import { bossHistory } from './boss';

export { plural };

export const TIERS = [
  { name: 'Бронза', className: 'bg-amber-600' },
  { name: 'Серебро', className: 'bg-slate-400' },
  { name: 'Золото', className: 'bg-yellow-400' },
];

export const CATEGORIES = [
  { id: 'deeds', label: 'Дела' },
  { id: 'habits', label: 'Привычки и серии' },
  { id: 'focus', label: 'Фокус' },
  { id: 'growth', label: 'Рост' },
  { id: 'secret', label: 'Секретные' },
];

const count = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`;

const byTime = (a, b) => (a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : 0);
const hourOf = (iso) => new Date(iso).getHours();

// Метрика «сколько раз»: даты отсортированы, n-я ступень достигнута в n-ю дату.
function countMetric(dates) {
  return { value: dates.length, reachedAt: (n) => dates[n - 1] ?? null };
}

// Метрика «лучший результат»: ряд {at, value} по времени, ступень — первый раз, когда value >= n.
function maxMetric(series) {
  let best = 0;
  for (const p of series) best = Math.max(best, p.value);
  return {
    value: best,
    reachedAt: (n) => series.find((p) => p.value >= n)?.at ?? null,
  };
}

// Серия подряд идущих дней (дни отсортированы и уникальны).
function streakSeries(days, isNext) {
  const series = [];
  let streak = 0;
  let prev = null;
  for (const day of days) {
    streak = prev && isNext(prev, day) ? streak + 1 : 1;
    series.push({ at: day, value: streak });
    prev = day;
  }
  return series;
}

const uniqueSorted = (list) => [...new Set(list)].sort();

// Предыдущий день по расписанию привычки (не дальше недели назад).
function prevDueDay(item, day) {
  let d = addDays(day, -1);
  for (let i = 0; i < 7; i++, d = addDays(d, -1)) {
    if (isDueOn(item, d)) return d;
  }
  return null;
}

export const ACHIEVEMENTS = [
  {
    id: 'first_step', category: 'deeds', icon: '👣', title: 'Первый шаг', tiers: [1],
    goal: () => 'Выполни первое дело',
    fact: () => 'Первое выполненное дело',
    metric: ({ done }) => countMetric(done.map((c) => c.completedAt)),
  },
  {
    id: 'deeds', category: 'deeds', icon: '⚒️', title: 'Делатель', tiers: [10, 100, 500],
    goal: (n) => `Выполни ${count(n, 'дело', 'дела', 'дел')}`,
    fact: (n) => `${count(n, 'дело', 'дела', 'дел')} за всё время`,
    metric: ({ done }) => countMetric(done.map((c) => c.completedAt)),
  },
  {
    id: 'busy_day', category: 'deeds', icon: '⚡', title: 'Продуктивный день', tiers: [5, 10, 15],
    goal: (n) => `Выполни ${count(n, 'дело', 'дела', 'дел')} за один день`,
    fact: (n) => `${count(n, 'дело', 'дела', 'дел')} за день`,
    metric: ({ done }) => {
      const perDay = {};
      return maxMetric(done.map((c) => {
        perDay[c.day] = (perDay[c.day] || 0) + 1;
        return { at: c.completedAt, value: perDay[c.day] };
      }));
    },
  },
  {
    id: 'early_bird', category: 'deeds', icon: '🌅', title: 'Ранняя пташка', tiers: [5, 20, 50],
    goal: (n) => `Выполни ${count(n, 'дело', 'дела', 'дел')} до 9 утра`,
    fact: (n) => `${count(n, 'дело', 'дела', 'дел')} до 9 утра`,
    metric: ({ done }) => countMetric(done.filter((c) => hourOf(c.completedAt) < 9).map((c) => c.completedAt)),
  },
  {
    id: 'goals', category: 'deeds', icon: '🎯', title: 'Довёл до конца', tiers: [1, 5, 15],
    goal: (n) => (n === 1 ? 'Закрой первую цель' : `Закрой ${count(n, 'цель', 'цели', 'целей')}`),
    fact: (n) => (n === 1 ? 'Первая закрытая цель' : `${count(n, 'цель', 'цели', 'целей')} закрыто`),
    metric: ({ done, goalIds }) => countMetric(done.filter((c) => goalIds.has(c.itemId)).map((c) => c.completedAt)),
  },
  {
    id: 'habit_streak', category: 'habits', icon: '🔥', title: 'Без пропусков', tiers: [7, 30, 100],
    goal: (n) => `Не пропусти привычку ${count(n, 'раз', 'раза', 'раз')} подряд`,
    fact: (n) => `привычка ${count(n, 'раз', 'раза', 'раз')} подряд`,
    metric: ({ done, habits }) => {
      const series = [];
      for (const item of habits) {
        const days = uniqueSorted(done.filter((c) => c.itemId === item.id).map((c) => c.day));
        series.push(...streakSeries(days, (prev, day) => prevDueDay(item, day) === prev));
      }
      return maxMetric(series.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)));
    },
  },
  {
    id: 'day_streak', category: 'habits', icon: '📅', title: 'Постоянство', tiers: [3, 7, 30],
    goal: (n) => `Делай хоть что-то ${count(n, 'день', 'дня', 'дней')} подряд`,
    fact: (n) => `${count(n, 'день', 'дня', 'дней')} подряд`,
    metric: ({ activityDays }) => maxMetric(streakSeries(activityDays, (prev, day) => addDays(prev, 1) === day)),
  },
  {
    id: 'all_quests', category: 'habits', icon: '⚔️', title: 'Все квесты дня', tiers: [1, 7, 30],
    goal: (n) => (n === 1 ? 'Закрой все квесты за день' : `Закрой все квесты ${count(n, 'день', 'дня', 'дней')}`),
    fact: (n) => (n === 1 ? 'Все квесты дня закрыты' : `все квесты за ${count(n, 'день', 'дня', 'дней')}`),
    metric: ({ completions }) => countMetric(
      completions.filter((c) => isDone(c) && c.questId === QUEST_ALL_BONUS_ID).map((c) => c.completedAt)
    ),
  },
  {
    id: 'boss_slayer', category: 'deeds', icon: '🐉', title: 'Охотник на боссов', tiers: [1, 5, 20],
    goal: (n) => (n === 1 ? 'Победи босса недели' : `Победи ${count(n, 'босса', 'боссов', 'боссов')} недели`),
    fact: (n) => (n === 1 ? 'Первый босс повержен' : `${count(n, 'босс', 'босса', 'боссов')} повержено`),
    metric: ({ completions }) => countMetric(bossHistory(completions).filter((f) => f.defeated).map((f) => f.defeatedAt)),
  },
  {
    id: 'mood_days', category: 'habits', icon: '🪞', title: 'Знаю себя', tiers: [7, 30, 100],
    goal: (n) => `Отметь настроение ${count(n, 'день', 'дня', 'дней')}`,
    fact: (n) => `настроение отмечено ${count(n, 'день', 'дня', 'дней')}`,
    metric: ({ moodDays }) => countMetric(moodDays),
  },
  {
    id: 'focus_sessions', category: 'focus', icon: '🍅', title: 'Помидорный фермер', tiers: [10, 50, 200],
    goal: (n) => `Заверши ${count(n, 'фокус-сессию', 'фокус-сессии', 'фокус-сессий')}`,
    fact: (n) => `${count(n, 'фокус-сессия', 'фокус-сессии', 'фокус-сессий')}`,
    metric: ({ focus }) => countMetric(focus.map((c) => c.completedAt)),
  },
  {
    id: 'focus_hours', category: 'focus', icon: '🧘', title: 'Глубокая работа', tiers: [5, 25, 100],
    goal: (n) => `Набери ${count(n, 'час', 'часа', 'часов')} фокуса`,
    fact: (n) => `${count(n, 'час', 'часа', 'часов')} фокуса`,
    metric: ({ focus }) => {
      let minutes = 0;
      return maxMetric(focus.map((c) => {
        minutes += c.minutes || 0;
        return { at: c.completedAt, value: Math.floor(minutes / 60) };
      }));
    },
  },
  {
    id: 'level', category: 'growth', icon: '⭐', title: 'Уровень', tiers: [5, 10, 20],
    goal: (n) => `Достигни ${n} уровня`,
    fact: (n) => `${n} уровень`,
    metric: ({ sorted }) => {
      let xp = 0;
      return maxMetric(sorted.map((c) => {
        xp += c.xp || 0;
        return { at: c.completedAt, value: calculateLevel(Math.max(0, xp)) };
      }));
    },
  },
  {
    id: 'versatile', category: 'growth', icon: '🧭', title: 'Разносторонний', tiers: [10, 30, 100],
    goal: (n) => `Выполни по ${count(n, 'делу', 'дела', 'дел')} на каждую характеристику`,
    fact: (n) => `по ${count(n, 'делу', 'дела', 'дел')} на каждую характеристику`,
    metric: ({ done }) => {
      const perStat = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
      return maxMetric(done.filter((c) => c.statType in perStat).map((c) => {
        perStat[c.statType]++;
        return { at: c.completedAt, value: Math.min(...Object.values(perStat)) };
      }));
    },
  },
  {
    id: 'night_knight', category: 'secret', secret: true, icon: '🌙', title: 'Полночный рыцарь', tiers: [1],
    hint: 'Бывает, что дела делаются, пока все спят',
    goal: () => 'Выполни дело между полуночью и 4 утра',
    fact: () => 'Дело, сделанное глубокой ночью',
    metric: ({ done }) => countMetric(done.filter((c) => hourOf(c.completedAt) < 4).map((c) => c.completedAt)),
  },
  {
    id: 'comeback', category: 'secret', secret: true, icon: '🌱', title: 'Возвращение', tiers: [1],
    hint: 'Перерыв — не конец пути',
    goal: () => 'Вернись после недели перерыва и сделай дело',
    fact: () => 'Вернулся после перерыва',
    metric: ({ activityDays }) => countMetric(
      activityDays.filter((day, i) => i > 0 && addDays(activityDays[i - 1], 8) <= day)
    ),
  },
];

// Состояние всех достижений по данным пользователя.
export function evaluateAchievements({ completions = [], moods = [], items = [] }) {
  const sorted = [...completions].sort(byTime);
  const ctx = {
    completions,
    sorted,
    done: sorted.filter((c) => isDone(c) && c.questId !== QUEST_ALL_BONUS_ID),
    focus: sorted.filter(isFocus),
    activityDays: uniqueSorted(completions.filter(isActivity).map((c) => c.day)),
    moodDays: uniqueSorted(moods.map((m) => m.day)),
    goalIds: new Set(items.filter((i) => i.type === 'goal').map((i) => i.id)),
    habits: items.filter(isHabit),
  };

  return ACHIEVEMENTS.map((a) => {
    const { value, reachedAt } = a.metric(ctx);
    const reached = a.tiers.filter((t) => value >= t).length;
    const next = a.tiers[reached] ?? null;
    return {
      ...a,
      value,
      reached, // сколько ступеней получено
      next, // порог следующей ступени (null — всё получено)
      unlocks: a.tiers.slice(0, reached).map((threshold, tier) => ({
        id: unlockId(a.id, tier),
        tier,
        threshold,
        at: reachedAt(threshold),
      })),
    };
  });
}

export const unlockId = (achievementId, tier) => `${achievementId}.${tier}`;

// «Почти получено»: ближайшие к следующей ступени, где уже есть прогресс.
export function nearest(states, limit = 3) {
  return states
    .filter((s) => !s.secret && s.next && s.value > 0)
    .sort((a, b) => b.value / b.next - a.value / a.next)
    .slice(0, limit);
}

// Лента: все полученные ступени, новые сверху.
export function journal(states) {
  return states
    .flatMap((s) => s.unlocks.map((u) => ({ ...u, achievement: s })))
    .sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')));
}
