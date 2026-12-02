import { supabase } from './supabaseClient';
import { phraseText } from './phrases';
import { streakInfo, weekStart, tierFor } from './streak';
import { calculateLevel } from '../utils/statsCalculator';
import { localDay } from './gameRules';

// Друзья: код, ссылка-приглашение и сводка по другу из его активности по дням.

export const INVITE_PARAM = 'code';
const PENDING_KEY = 'winfinity_pending_friend';

// «k7m2qx», «K7M 2QX», «k7m-2qx» → «K7M-2QX». Пусто, если на код не похоже.
export function normalizeCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : '';
}

export const inviteLink = (code, origin = window.location.origin) => `${origin}/friends?${INVITE_PARAM}=${code}`;

// Код из ссылки запоминаем до входа: после регистрации человек попадёт сразу к добавлению.
export function rememberPendingCode(code) {
  try { if (code) localStorage.setItem(PENDING_KEY, code); } catch { /* приватный режим */ }
}
// Есть ли код, который ждёт добавления (не забирая его).
export function hasPendingCode() {
  try { return Boolean(localStorage.getItem(PENDING_KEY)); } catch { return false; }
}
export function takePendingCode() {
  try {
    const code = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    return code || '';
  } catch { return ''; }
}

const ERRORS = {
  code_not_found: 'Такого кода нет. Проверь буквы и цифры.',
  own_code: 'Это твой собственный код 🙂',
  too_many_friends: 'Друзей уже 100, больше нельзя.',
  friend_has_too_many_friends: 'У этого человека уже 100 друзей.',
  not_authenticated: 'Войди в аккаунт, чтобы добавлять друзей.',
  not_friends: 'Вы больше не друзья.',
  bad_week: 'Не та неделя: проверь дату на устройстве.',
  too_many_challenges: 'Другу уже висят 3 твоих испытания. Подожди, пока ответит.',
  bad_title: 'Напиши, что сделать: до 80 символов.',
  challenge_not_found: 'Это испытание уже неактуально.',
  already_in_squad: 'Ты уже в отряде. Сначала выйди из него.',
  friend_in_squad: 'Друг уже в другом отряде.',
  squad_full: 'В отряде уже 5 человек.',
  bad_name: 'Название отряда: от 1 до 30 символов.',
  no_invite: 'Это приглашение уже неактуально.',
  not_in_squad: 'Сначала создай отряд.',
  too_many_attempts: 'Слишком много попыток. Подожди немного и попробуй снова.',
  bad_item: 'Задача испытания не найдена. Попробуй принять его ещё раз.',
};
export function friendError(error) {
  const msg = String(error?.message || error || '');
  const key = Object.keys(ERRORS).find((k) => msg.includes(k));
  if (key) return ERRORS[key];
  // Функции нет в базе (миграция не применена): человеку незачем видеть имена SQL-файлов.
  if (/does not exist|could not find the function|schema cache/i.test(msg)) {
    console.error('Функция друзей не найдена в базе:', msg);
    return 'Эта функция сейчас недоступна. Попробуй позже.';
  }
  return 'Не получилось. Проверь интернет и попробуй ещё раз.';
}

export async function addFriend(code) {
  const { data, error } = await supabase.rpc('add_friend', { code });
  if (error) throw error;
  // Неверный код база возвращает ответом, а не ошибкой: так попытка засчитывается в лимит.
  if (data?.error) throw new Error(data.error);
  return data;
}

// Новый код друга: старый код и старые ссылки перестают работать.
export async function resetFriendCode() {
  const { data, error } = await supabase.rpc('reset_friend_code');
  if (error) throw error;
  return data;
}

export async function removeFriend(id) {
  const { error } = await supabase.rpc('remove_friend', { friend: id });
  if (error) throw error;
}

export async function fetchFriends() {
  const { data, error } = await supabase.rpc('friends_overview');
  if (error) throw error;
  return data || [];
}

// Сводка по другу: те же правила серии и недели, что и у тебя.
export function friendSummary(row, today = localDay()) {
  const activity = Array.isArray(row.activity) ? row.activity : [];
  const active = new Set(activity.filter((a) => a.n > 0).map((a) => a.d));
  const streak = streakInfo(active, today);
  const monday = weekStart(today);
  let weekXp = 0;
  let todayCount = 0;
  for (const a of activity) {
    if (a.d >= monday && a.d <= today) weekXp += a.xp;
    if (a.d === today) todayCount = a.n;
  }
  return {
    id: row.id,
    name: row.name || 'Герой',
    avatar: row.avatar || null,
    level: calculateLevel(row.total_xp || 0),
    streak: streak.current,
    tier: tierFor(streak.best),
    today: todayCount,
    weekXp: Math.max(0, weekXp),
    since: row.friends_since,
    cheeredToday: row.cheered_on === today,
  };
}

// «Красава»: огонёк другу, один в день. Пуш — отдельным запросом, его сбой огонёк не отменяет.
export async function sendCheer(friendId, day = localDay(), emoji = '🔥') {
  const { data, error } = await supabase.rpc('send_cheer', { friend: friendId, day, emoji });
  if (error) throw error;
  if (data) {
    supabase.auth.getSession()
      .then(({ data: s }) => fetch('/api/cheer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s?.session?.access_token || ''}` },
        body: JSON.stringify({ friendId }),
      }))
      .catch(() => { /* без пуша друг увидит огонёк при входе */ });
  }
  return data;
}

// Новые огоньки мне (и сразу помечаем просмотренными).
export async function takeCheers() {
  const { data, error } = await supabase.rpc('take_cheers');
  if (error) throw error;
  return data || [];
}

// Текст тоста: «Аня: 🔥 Красава!» или «Аня и ещё 2 подбодрили тебя 🔥».
export function cheersMessage(list) {
  if (!list?.length) return '';
  const names = [...new Set(list.map((c) => c.name || 'Друг'))];
  if (names.length === 1) {
    const last = list[list.length - 1];
    return `${names[0]}: ${last.emoji} ${phraseText(last.emoji)}`;
  }
  return `${names[0]} и ещё ${names.length - 1} подбодрили тебя 🔥`;
}
