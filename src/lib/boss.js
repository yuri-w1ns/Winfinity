import { localDay, addDays } from './gameRules.js';
import { weekStart } from './streak.js';

// Босс недели. Каждый понедельник приходит новый, у него полоска здоровья.
// Каждый заработанный XP за неделю — удар. Штраф за пропущенную привычку лечит босса.
// Победил до конца воскресенья — трофей в коллекцию (и достижение «Охотник на боссов»).
// Всё считается из журнала выполнений: в базе ничего хранить не нужно.

export const BOSSES = [
  { id: 'procrastination', name: 'Дракон Прокрастинации', icon: '🐉', taunt: 'Сделаешь потом, да?' },
  { id: 'scroll', name: 'Кракен Ленты', icon: '🦑', taunt: 'Ещё одно видео, и точно за дело…' },
  { id: 'fatigue', name: 'Зомби Усталости', icon: '🧟', taunt: 'После работы сил нет. Ложись.' },
  { id: 'chaos', name: 'Паук Хаоса', icon: '🕷️', taunt: 'Где твой план? Его нет.' },
  { id: 'time', name: 'Пожиратель Времени', icon: '👾', taunt: 'Куда делся вечер? Я съел.' },
  { id: 'later', name: 'Демон «Завтра»', icon: '👹', taunt: 'Начнёшь с понедельника.' },
];

export const BOSS_MIN_HP = 150;
export const BOSS_MAX_HP = 1500;
const HISTORY_WEEKS = 4;
// Босс чуть слабее твоей обычной недели: победа реальна, но без халявы.
const HP_SHARE = 0.85;

const weekIndex = (monday) => Math.round((Date.parse(`${monday}T00:00:00Z`) / 86400000 - 4) / 7);

// Кто приходит на неделю: по кругу, без случайности, у всех одинаково.
export const bossForWeek = (monday) => BOSSES[((weekIndex(monday) % BOSSES.length) + BOSSES.length) % BOSSES.length];

// XP, набранный за дни [from, to] (штрафы вычитаются).
function xpBetween(completions, from, to) {
  let sum = 0;
  for (const c of completions) if (c.day >= from && c.day <= to) sum += Number(c.xp) || 0;
  return sum;
}

// Здоровье босса: от средней активной недели из последних четырёх.
export function bossHp(completions, monday) {
  const weeks = [];
  for (let i = 1; i <= HISTORY_WEEKS; i++) {
    const from = addDays(monday, -7 * i);
    const xp = xpBetween(completions, from, addDays(from, 6));
    if (xp > 0) weeks.push(xp);
  }
  const avg = weeks.length ? weeks.reduce((a, b) => a + b, 0) / weeks.length : 0;
  const hp = Math.round((avg * HP_SHARE) / 10) * 10;
  return Math.min(BOSS_MAX_HP, Math.max(BOSS_MIN_HP, hp));
}

// Бой одной недели: урон, остаток здоровья и когда пал босс.
export function bossFight(completions, monday, today = localDay()) {
  const sunday = addDays(monday, 6);
  const hp = bossHp(completions, monday);
  const week = completions
    .filter((c) => c.day >= monday && c.day <= sunday && c.day <= today)
    .sort((a, b) => (a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : 0));
  let damage = 0;
  let defeatedAt = null;
  for (const c of week) {
    damage += Number(c.xp) || 0;
    if (!defeatedAt && damage >= hp) defeatedAt = c.completedAt || c.day;
  }
  damage = Math.max(0, damage);
  const finished = today > sunday;
  return {
    boss: bossForWeek(monday),
    monday,
    hp,
    damage,
    left: Math.max(0, hp - damage),
    defeated: Boolean(defeatedAt),
    defeatedAt,
    // дней до конца боя, включая сегодня
    daysLeft: finished ? 0 : Math.round((Date.parse(sunday) - Date.parse(today)) / 86400000) + 1,
    finished,
  };
}

// Бой текущей недели.
export const currentBoss = (completions, today = localDay()) => bossFight(completions, weekStart(today), today);

// Все прошлые и текущий бои с первой недели активности. Нужны для трофеев.
export function bossHistory(completions, today = localDay()) {
  let first = null;
  for (const c of completions) if (!first || c.day < first) first = c.day;
  if (!first) return [];
  const fights = [];
  for (let m = weekStart(first); m <= today; m = addDays(m, 7)) fights.push(bossFight(completions, m, today));
  return fights;
}
