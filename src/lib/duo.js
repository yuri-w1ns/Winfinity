import { supabase } from './supabaseClient';
import { useAppStore } from '../store/useAppStore';
import { completionForQuest } from './completions';
import { localDay } from './gameRules';

// Парный квест дня: напарники выбрали друг друга, каждый закрывает DUO_TARGET дел.
// Сделали оба — по DUO_BONUS_XP. Бонус проверяет база (supabase/schema.sql).
export const DUO_TARGET = 3;
export const DUO_BONUS_XP = 30;

export const duoQuestId = (day) => `duo:${day}`;

export async function setDuoPartner(friendId) {
  const { error } = await supabase.rpc('set_duo_partner', { friend: friendId });
  if (error) throw error;
}

export async function fetchDuoStatus(day = localDay()) {
  const { data, error } = await supabase.rpc('duo_status', { day });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row || { partner: null, mutual: false, mine: 0, theirs: 0, chosen_by: [] };
}

// Мои дела за день — как считает база: выполненные задачи и привычки.
export const myDuoCount = (completions, day) =>
  completions.filter((c) => c.day === day && (c.kind ?? 'done') === 'done' && c.itemId).length;

// Состояние карточки. Чистая функция — проверяется тестом.
export function duoState(status, completions, day) {
  const mine = myDuoCount(completions, day);
  const theirs = status?.theirs || 0;
  const claimed = completions.some((c) => c.questId === duoQuestId(day));
  if (!status?.partner) return { stage: 'none', mine, theirs, claimed };
  if (!status.mutual) return { stage: 'waiting', mine, theirs, claimed };
  if (claimed) return { stage: 'claimed', mine, theirs, claimed };
  if (mine >= DUO_TARGET && theirs >= DUO_TARGET) return { stage: 'ready', mine, theirs, claimed };
  return { stage: 'active', mine, theirs, claimed };
}

export function claimDuoBonus(day = localDay()) {
  const store = useAppStore.getState();
  const questId = duoQuestId(day);
  if (store.completions.some((c) => c.questId === questId)) return false;
  store.addCompletion(completionForQuest({ id: questId, xp: DUO_BONUS_XP, title: 'Парный квест дня' }));
  return true;
}
