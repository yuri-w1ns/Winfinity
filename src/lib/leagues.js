import { supabase } from './supabaseClient';
import { addDays, localDay } from './gameRules';
import { weekStart } from './streak';
import { plural } from './plural';

// Лиги недели (supabase/leagues.sql). Группа до 30 человек одной лиги,
// в зачёт идёт не больше 200 XP в день, в воскресенье верх поднимается, низ опускается.

export const LEAGUE_DAILY_CAP = 200;
export const LEAGUE_GROUP_SIZE = 30;

export const LEAGUES = [
  { name: 'Бронза', badge: 'bg-amber-700/15 text-amber-800' },
  { name: 'Серебро', badge: 'bg-slate-400/20 text-slate-700' },
  { name: 'Золото', badge: 'bg-yellow-400/25 text-yellow-800' },
  { name: 'Изумруд', badge: 'bg-emerald-500/15 text-emerald-800' },
  { name: 'Алмаз', badge: 'bg-sky-400/20 text-sky-800' },
];
export const leagueName = (tier) => LEAGUES[tier]?.name || LEAGUES[0].name;

// Куда двигаться по итогам недели: 1 вверх, 0 остаёшься, −1 вниз.
// Та же формула, что league_move в базе: вверх до 5 лучших (не больше трети группы),
// вниз до 5 худших (не больше трети) и все, кто за неделю ничего не набрал.
export function leagueMove(rank, size, xp, tier) {
  if (xp > 0 && tier < LEAGUES.length - 1 && rank <= Math.min(5, Math.ceil(size / 3))) return 1;
  if (tier > 0 && (xp <= 0 || rank > size - Math.min(5, Math.floor(size / 3)))) return -1;
  return 0;
}

// Мой XP для лиги за неделю по журналу: по дням, не больше 200 в день.
export function leagueWeekXp(completions, today = localDay()) {
  const week = weekStart(today);
  const sunday = addDays(week, 6);
  const byDay = new Map();
  for (const c of completions || []) {
    if (c.xp > 0 && c.day >= week && c.day <= sunday) byDay.set(c.day, (byDay.get(c.day) || 0) + c.xp);
  }
  let sum = 0;
  for (const xp of byDay.values()) sum += Math.min(xp, LEAGUE_DAILY_CAP);
  return sum;
}

export const daysLeftInWeek = (today = localDay()) =>
  Math.round((Date.parse(addDays(weekStart(today), 6)) - Date.parse(today)) / 86400000) + 1;

// Записаться в лигу этой недели. → { joined, tier, prev_tier, prev_rank, prev_size }
export async function joinLeague(today = localDay()) {
  const { data, error } = await supabase.rpc('join_league', { week: weekStart(today) });
  if (error) throw error;
  return data || { joined: false };
}

// Моя группа: [{ id, name, avatar, xp, rank, size, tier, me }]
export async function fetchLeagueBoard(today = localDay()) {
  const { data, error } = await supabase.rpc('league_board', { week: weekStart(today) });
  if (error) throw error;
  return data || [];
}

// Итог прошлой недели одной фразой. null — прошлой недели в лиге не было.
export function leagueResult(info) {
  if (!info?.joined || info.prev_rank == null || info.prev_tier == null) return null;
  const move = Math.sign(info.tier - info.prev_tier);
  const place = `${info.prev_rank}-е место из ${info.prev_size}`;
  const text = move > 0
    ? `${place} на прошлой неделе. Ты поднялся в лигу «${leagueName(info.tier)}»`
    : move < 0
      ? `${place} на прошлой неделе. Лига «${leagueName(info.tier)}», отыграешься`
      : `${place} на прошлой неделе. Остаёшься в лиге «${leagueName(info.tier)}»`;
  return { move, text };
}

export const placeText = (rank, size) => `${rank}-е место из ${size} ${plural(size, 'участника', 'участников', 'участников')}`;
