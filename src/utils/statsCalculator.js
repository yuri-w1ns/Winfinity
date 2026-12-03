import {
  STAT_HALF_LIFE_DAYS, STAT_KEYS, STAT_MAX, STAT_FADING_AFTER_DAYS, QUEST_ALL_BONUS_ID,
  localDay, isDueOn,
} from '../lib/gameRules';
import { isDone, isBonus, isActivity } from '../lib/completions';
import { streakInfo } from '../lib/streak';

// Расчет уровня на основе общего опыта
// Опыт из localStorage мог испортиться (отрицательный, строка): без этого был бы NaN.
const safeXP = (xp) => Math.max(0, Number(xp) || 0);

export const calculateLevel = (totalXP) => {
  // Формула: level = sqrt(XP / 100)
  // 100 XP = 1 lvl, 400 XP = 2 lvl, 900 XP = 3 lvl и т.д.
  return Math.floor(Math.sqrt(safeXP(totalXP) / 100)) + 1;
};

// XP для следующего уровня
export const getXPForNextLevel = (currentLevel) => {
  return (currentLevel * currentLevel) * 100;
};

// Прогресс до следующего уровня (0-100%)
export const getLevelProgress = (rawXP) => {
  const totalXP = safeXP(rawXP);
  const currentLevel = calculateLevel(totalXP);
  const currentLevelXP = ((currentLevel - 1) * (currentLevel - 1)) * 100;
  const nextLevelXP = getXPForNextLevel(currentLevel);
  const xpInCurrentLevel = totalXP - currentLevelXP;
  const xpNeededForLevel = nextLevelXP - currentLevelXP;

  return Math.min(100, Math.floor((xpInCurrentLevel / xpNeededForLevel) * 100));
};

// Получение звания на основе уровня (Космическая продуктивность)
export const getTitleForLevel = (level) => {
  if (level >= 50) return 'Сверхновая Продуктивности'; // Productivity Supernova
  if (level >= 30) return 'Галактический Архитектор'; // Galactic Architect
  if (level >= 20) return 'Повелитель Орбиты'; // Orbit Master
  if (level >= 15) return 'Командор Звездного Флота'; // Star Fleet Commander
  if (level >= 10) return 'Капитан Крейсера'; // Cruiser Captain
  if (level >= 7) return 'Пилот Гиперпрыжка'; // Hyperspace Pilot
  if (level >= 4) return 'Астронавт Эффективности'; // Efficiency Astronaut
  if (level >= 2) return 'Космический Кадет'; // Space Cadet
  return 'Наблюдатель'; // Observer
};

// ============================================================
//  Этап 3: всё считается из журнала выполнений (completions).
//  Запись журнала: { day: 'YYYY-MM-DD', completedAt, xp, statType, statBonus, ... }
// ============================================================

const DAY_MS = 24 * 60 * 60 * 1000;

// Значение одной характеристики на момент `at`: каждый бонус затухает
// по экспоненте с периодом полураспада halfLife дней. Будущие записи не считаются.
function statValueAt(completions, statKey, at) {
  const halfLife = STAT_HALF_LIFE_DAYS[statKey];
  let sum = 0;
  for (const c of completions) {
    if (c.statType !== statKey || !c.statBonus) continue;
    const ageDays = (at - new Date(c.completedAt).getTime()) / DAY_MS;
    if (ageDays < 0) continue;
    sum += c.statBonus * Math.pow(0.5, ageDays / halfLife);
  }
  return Math.min(STAT_MAX, sum);
}

// Характеристики персонажа: текущее значение, тренд за неделю и флаг «падает».
// trend: 'up' | 'down' | 'flat'; fading: давно не было активности, а значение > 0.
export const calculateStats = (completions, now = new Date()) => {
  const at = now.getTime();
  const weekAgo = at - 7 * DAY_MS;
  const result = {};

  for (const key of STAT_KEYS) {
    const current = statValueAt(completions, key, at);
    const before = statValueAt(completions, key, weekAgo);
    const lastActivity = completions
      .filter((c) => c.statType === key && c.statBonus)
      .reduce((max, c) => Math.max(max, new Date(c.completedAt).getTime()), 0);
    const idleDays = lastActivity ? (at - lastActivity) / DAY_MS : Infinity;

    const diff = current - before;
    result[key] = {
      current: Math.round(current),
      max: STAT_MAX,
      trend: diff > 0.5 ? 'up' : diff < -0.5 ? 'down' : 'flat',
      fading: current >= 1 && idleDays >= STAT_FADING_AFTER_DAYS,
    };
  }
  return result;
};

// Серия: сколько дней подряд было хоть одно выполнение или фокус-сессия.
// Сегодня ещё ничего не сделано — серия не рвётся (день не закончился).
// Один одиночный пропуск в неделю гасит заморозка (см. lib/streak.js).
export const activeDays = (completions) => new Set(completions.filter(isActivity).map((c) => c.day));

export const calculateStreak = (completions, today = localDay()) => streakInfo(activeDays(completions), today).current;

// Прогресс дня: «выполнено сегодня / всё на сегодня».
// На сегодня = привычки по расписанию + квесты дня + разовые задачи, отмеченные сегодня.
export const getTodayProgress = ({ items = [], completions = [], quests = [], today = localDay() }) => {
  // Привычки по расписанию на сегодня. Привычка, отмеченная в «не свой» день,
  // считается как дополнительное разовое дело.
  const dueHabitIds = new Set(items.filter((i) => isDueOn(i, today)).map((i) => i.id));
  let questsDone = 0;
  let habitsDone = 0;
  let oneOffDone = 0; // разовые задачи (в т.ч. уже удалённые) — и в числителе, и в знаменателе
  for (const c of completions) {
    if (c.day !== today || !isDone(c) || isBonus(c)) continue;
    if (c.questId) questsDone++;
    else if (dueHabitIds.has(c.itemId)) habitsDone++;
    else oneOffDone++;
  }
  const total = dueHabitIds.size + quests.length + oneOffDone;
  const completed = habitsDone + questsDone + oneOffDone;
  return {
    completed,
    total,
    percentage: total > 0 ? Math.min(100, Math.floor((completed / total) * 100)) : 0,
  };
};
