import { supabase } from './supabaseClient';
import { addDays, localDay } from './gameRules';
import { weekStart } from './streak';

// Дуэль недели: кто из двух друзей наберёт больше XP с понедельника по воскресенье.
// В базе только факт «дерёмся на этой неделе», счёт считаем из активности.

const opponentOf = (duel, me) => (duel.user_a === me ? duel.user_b : duel.user_a);

export async function fetchDuels() {
  const { data, error } = await supabase.from('duels').select('user_a, user_b, week, created_by, created_at');
  if (error) throw error;
  return data || [];
}

export async function startDuel(friendId, today = localDay()) {
  const { data, error } = await supabase.rpc('start_duel', { friend: friendId, week: weekStart(today) });
  if (error) throw error;
  return data;
}

// Сумма XP за неделю: у себя — из журнала, у друга — из активности по дням.
const sumWeek = (rows, week, today, dayKey) => {
  const sunday = addDays(week, 6);
  let sum = 0;
  for (const r of rows || []) {
    const d = r[dayKey];
    if (d >= week && d <= sunday && d <= today) sum += Number(r.xp) || 0;
  }
  return Math.max(0, sum);
};

// Счёт одной дуэли.
export function duelScore(week, myCompletions, friendActivity, today = localDay()) {
  const me = sumWeek(myCompletions, week, today, 'day');
  const them = sumWeek(friendActivity, week, today, 'd');
  const sunday = addDays(week, 6);
  const finished = today > sunday;
  const daysLeft = finished ? 0 : Math.round((Date.parse(sunday) - Date.parse(today)) / 86400000) + 1;
  const lead = me > them ? 'me' : me < them ? 'them' : 'tie';
  return { week, me, them, finished, daysLeft, lead };
}

// Дуэли с каждым другом: текущая (если есть) и счёт побед в прошлых.
// → Map(friendId → { current, wins, losses, draws })
export function duelsByFriend(duels, myId, myCompletions, activityById, today = localDay()) {
  const thisWeek = weekStart(today);
  const map = new Map();
  for (const d of duels || []) {
    const friendId = opponentOf(d, myId);
    const activity = activityById.get(friendId);
    if (!activity) continue; // уже не друзья
    const entry = map.get(friendId) || { current: null, wins: 0, losses: 0, draws: 0 };
    const score = { ...duelScore(d.week, myCompletions, activity, today), byMe: d.created_by === myId };
    if (d.week === thisWeek) entry.current = score;
    else if (score.finished) {
      if (score.lead === 'me') entry.wins += 1;
      else if (score.lead === 'them') entry.losses += 1;
      else entry.draws += 1;
    }
    map.set(friendId, entry);
  }
  return map;
}

// Новые вызовы мне: созданы другом после последней проверки.
export const incomingDuels = (duels, myId, since) =>
  (duels || []).filter((d) => d.created_by !== myId && d.created_at > since);
