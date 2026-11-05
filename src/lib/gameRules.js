// Правила игры в одном месте. Те же границы продублированы в базе
// (CHECK-ограничения в supabase/schema.sql), чтобы их нельзя было обойти
// запросом в обход интерфейса.
export const XP_MIN = 1;
export const XP_MAX = 40;
export const STAT_BONUS_MIN = 1;
export const STAT_BONUS_MAX = 5;

// Награду за задачу не вводят числом (так её было легко накрутить),
// а выбирают размер. Значения совпадают с проверкой в базе (этап 8).
export const TASK_SIZES = [
  { id: 'small', label: 'Маленькая', hint: 'до 15 минут', xp: 10, statBonus: 1 },
  { id: 'normal', label: 'Обычная', hint: 'до часа', xp: 20, statBonus: 2 },
  { id: 'big', label: 'Большая', hint: 'больше часа', xp: 40, statBonus: 4 },
];
export const DEFAULT_TASK_SIZE = TASK_SIZES[1];

// Цель — большой результат, к которому идёшь неделями, поэтому за неё
// опыта в 2,5 раза больше, чем за задачу того же размера (25 / 50 / 100).
// В базе у элемента хранится базовая награда (1–40), множитель применяется
// при выполнении, а журнал выполнений принимает до 100 XP.
export const GOAL_XP_MULTIPLIER = 2.5;
export const rewardXP = (type, baseXP) => (type === 'goal' ? Math.round(baseXP * GOAL_XP_MULTIPLIER) : baseXP);

// Размер, ближайший к награде (старые задачи с произвольным XP и задания от ИИ).
export function sizeForXP(xp) {
  const n = Number(xp);
  if (!Number.isFinite(n)) return DEFAULT_TASK_SIZE;
  return TASK_SIZES.reduce((best, s) => (Math.abs(s.xp - n) < Math.abs(best.xp - n) ? s : best));
}

// Потолок опыта за день (задачи, квесты и фокус вместе). Страховка от накрутки:
// всё, что сверху, засчитывается как 0 XP. Совпадает с базой (этап 8).
export const DAILY_XP_CAP = 400;

// Сколько опыта ещё можно получить сегодня с учётом уже полученного.
// completions — журнал, day — день новой записи.
export function capXP(xp, completions, day) {
  if (xp <= 0) return xp;
  const earned = completions
    .filter((c) => c.day === day && c.xp > 0)
    .reduce((sum, c) => sum + c.xp, 0);
  return Math.max(0, Math.min(xp, DAILY_XP_CAP - earned));
}
// Длина названий задач и папок (в базе для задач — items_title_length).
export const TITLE_MAX_LENGTH = 200;

// Зажимает число в диапазон [min, max]. Мусор (NaN, строки) -> fallback.
export function clamp(value, min, max, fallback = min) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const clampXP = (v) => clamp(v, XP_MIN, XP_MAX, 10);
export const clampStatBonus = (v) => clamp(v, STAT_BONUS_MIN, STAT_BONUS_MAX, 1);

// ---------- Этап 3: привычки, затухание, квесты ----------

// Бонус опытом за выполнение всех трёх квестов дня.
export const QUEST_ALL_BONUS_XP = 25;
export const QUEST_ALL_BONUS_ID = 'daily_bonus';
export const QUESTS_PER_DAY = 3;

// Период полураспада характеристик в днях: через столько дней
// от бонуса остаётся половина. Чем меньше — тем быстрее падает без работы.
export const STAT_HALF_LIFE_DAYS = {
  health: 7,
  strength: 14,
  mind: 21,
  success: 30,
};
export const STAT_KEYS = Object.keys(STAT_HALF_LIFE_DAYS);
export const STAT_MAX = 100;
// Штраф за пропущенную привычку начисляется максимум за столько последних дней
// (чтобы после отпуска не прилетела лавина минусов).
export const HABIT_PENALTY_LOOKBACK_DAYS = 7;
// Столько дней без активности по характеристике — и она помечается «падает».
export const STAT_FADING_AFTER_DAYS = 3;

// Локальная дата 'YYYY-MM-DD' (не UTC: для пользователя «сегодня» — его сегодня).
export function localDay(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// 'YYYY-MM-DD' -> Date (полночь по местному времени).
export function parseDay(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Сдвиг даты-строки на n дней (через календарь, а не миллисекунды —
// так переход на летнее время не ломает счёт).
export function addDays(dayStr, n) {
  const d = parseDay(dayStr);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

export const isHabit = (item) => Array.isArray(item?.repeatDays) && item.repeatDays.length > 0;

// Нужно ли выполнять привычку в этот день (0 = вс ... 6 = сб).
export const isDueOn = (item, dayStr) => isHabit(item) && item.repeatDays.includes(parseDay(dayStr).getDay());

// ---------- Этап 4: помодоро ----------

// Длительность фокус-сессии в минутах (то же ограничение стоит в базе).
export const FOCUS_MIN_MINUTES = 5;
export const FOCUS_MAX_MINUTES = 90;
// Больше 10 часов фокуса в день опыт не даёт: защита от накрутки.
export const FOCUS_DAILY_CAP_MINUTES = 600;
// 1 XP за каждые 5 минут фокуса: 25 минут = 5 XP.
export const focusXP = (minutes) => Math.floor(minutes / 5);
export const FOCUS_STAT_BONUS = 1;
// Сессия без задачи качает Разум.
export const FOCUS_DEFAULT_STAT = 'mind';
