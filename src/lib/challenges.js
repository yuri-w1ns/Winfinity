import { supabase } from './supabaseClient';
import { useAppStore } from '../store/useAppStore';
import { createItem } from './itemLogic';
import { completionForQuest } from './completions';
import { localDay, TASK_SIZES } from './gameRules';

// Испытание другу: «30 отжиманий сегодня». Друг принимает — у него появляется задача.
// Выполнил — оба получают бонус. Бонус проверяет база (этап 15.4), клиент только просит.

export const CHALLENGE_BONUS_XP = 10; // как challenge_xp в supabase/schema.sql
export const CHALLENGE_TITLE_MAX = 80;
export const CHALLENGE_IDEAS = ['30 отжиманий', '2 фокуса по 25 минут', 'Без соцсетей до вечера', 'Прогулка 30 минут', '20 слов на английском'];

const bonusQuestId = (id) => `challenge:${id}`;

export async function fetchChallenges() {
  const { data, error } = await supabase.from('challenges')
    .select('id, from_user, to_user, title, status, item_id, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function sendChallenge(friendId, title) {
  const { data, error } = await supabase.rpc('send_challenge', { friend: friendId, title });
  if (error) throw error;
  return data;
}

// Принять: создаём задачу на сегодня и только потом сообщаем базе её id.
export async function acceptChallenge(challenge, fromName) {
  const store = useAppStore.getState();
  const item = createItem({
    title: `${challenge.title} (испытание от ${fromName})`,
    icon: '⚔️',
    dueDate: localDay(),
    xpReward: TASK_SIZES[1].xp,
    statBonus: TASK_SIZES[1].statBonus,
    statType: 'success',
  }, { type: 'task', items: store.tasks });
  store.setItems('tasks', (prev) => [item, ...prev]);
  // База проверяет, что задача уже есть и она моя: ждём, пока запись долетит.
  await useAppStore.getState().waitForSync();
  const { error } = await supabase.rpc('answer_challenge', { challenge: challenge.id, accept: true, item: item.id });
  if (error) {
    store.setItems('tasks', (prev) => prev.filter((t) => t.id !== item.id));
    throw error;
  }
  return item;
}

export async function declineChallenge(challenge) {
  const { error } = await supabase.rpc('answer_challenge', { challenge: challenge.id, accept: false });
  if (error) throw error;
}

// Бонус за испытание. Повторно не начислится: база не пустит, а локально проверяем журнал.
export function takeChallengeBonus(challenge) {
  const store = useAppStore.getState();
  const questId = bonusQuestId(challenge.id);
  if (store.completions.some((c) => c.questId === questId)) return false;
  store.addCompletion(completionForQuest({ id: questId, xp: CHALLENGE_BONUS_XP, title: `Испытание: ${challenge.title}` }));
  return true;
}

// Что нужно сделать с испытаниями сейчас. Чистая функция — проверяется тестом.
//  incoming — новые испытания мне (ждут ответа);
//  toFinish — мои принятые, задача которых уже выполнена (сказать базе);
//  bonuses — выполненные испытания, бонус за которые я ещё не забрал.
export function challengeActions(list, myId, completions) {
  const doneItems = new Set(completions.filter((c) => (c.kind ?? 'done') === 'done' && c.itemId).map((c) => c.itemId));
  const taken = new Set(completions.filter((c) => c.questId).map((c) => c.questId));
  const incoming = [];
  const toFinish = [];
  const bonuses = [];
  for (const ch of list || []) {
    if (ch.status === 'pending' && ch.to_user === myId) incoming.push(ch);
    if (ch.status === 'accepted' && ch.to_user === myId && ch.item_id && doneItems.has(ch.item_id)) toFinish.push(ch);
    if (ch.status === 'done' && !taken.has(bonusQuestId(ch.id))) bonuses.push(ch);
  }
  return { incoming, toFinish, bonuses };
}
