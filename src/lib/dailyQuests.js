import { QUEST_CATALOG } from '../data/quests';
import { QUESTS_PER_DAY, STAT_KEYS, parseDay } from './gameRules';
import { calculateStats } from '../utils/statsCalculator';

// Детерминированный генератор случайных чисел: одинаковое зерно — одинаковые квесты.
// Так квесты дня не меняются при перезагрузке и одинаковы на всех устройствах.
function seededRandom(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  // mulberry32
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list, count, rand) {
  const pool = [...list];
  const result = [];
  while (result.length < count && pool.length) {
    result.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return result;
}

// Самая слабая характеристика на НАЧАЛО дня: если считать по текущим значениям,
// выполненный квест поднимал бы характеристику и квесты менялись бы посреди дня.
// При равенстве (например, у нового игрока всё по нулям) выбираем случайно, но стабильно.
export function weakestStatAtStartOfDay(completions, day, rand = Math.random) {
  const before = completions.filter((c) => c.day < day);
  const stats = calculateStats(before, parseDay(day));
  const min = Math.min(...STAT_KEYS.map((key) => stats[key].current));
  const candidates = STAT_KEYS.filter((key) => stats[key].current === min);
  return candidates[Math.floor(rand() * candidates.length)];
}

// 3 квеста дня: 2 на самую слабую характеристику + 1 на случайную другую.
export function pickDailyQuests({ userId = 'guest', day, completions = [] }) {
  const rand = seededRandom(`${userId}:${day}`);
  const weakest = weakestStatAtStartOfDay(completions, day, rand);
  const main = pick(QUEST_CATALOG.filter((q) => q.statType === weakest), QUESTS_PER_DAY - 1, rand);
  const extra = pick(QUEST_CATALOG.filter((q) => q.statType !== weakest), 1, rand);
  return [...main, ...extra];
}
