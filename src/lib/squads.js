import { supabase } from './supabaseClient';
import { useAppStore } from '../store/useAppStore';
import { completionForQuest } from './completions';
import { localDay } from './gameRules';
import { weekStart } from './streak';

// Отряд до 5 друзей с общей целью недели (supabase/schema.sql).
// Цель — SQUAD_TARGET_PER_MEMBER XP на каждого участника, вместе. Дошли — каждый забирает бонус.
export const SQUAD_MAX = 5;
export const SQUAD_TARGET_PER_MEMBER = 250;
export const SQUAD_BONUS_XP = 50;
export const SQUAD_NAME_MAX = 30;

export const squadQuestId = (week) => `squad:${week}`;

const EMPTY = { squad: null, members: [], invited: [], invites: [] };

export async function fetchSquad(today = localDay()) {
  const { data, error } = await supabase.rpc('squad_status', { week: weekStart(today) });
  if (error) throw error;
  return { ...EMPTY, ...(data || {}) };
}

const call = async (fn, args) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
};
export const createSquad = (name) => call('create_squad', { name: name.trim() });
export const inviteToSquad = (friendId) => call('invite_to_squad', { friend: friendId });
export const answerSquadInvite = (squadId, accept) => call('answer_squad_invite', { squad: squadId, accept });
export const leaveSquad = () => call('leave_squad');

// Прогресс отряда за неделю. Чистая функция — проверяется тестом.
export function squadProgress(status, completions, today = localDay()) {
  const members = [...(status?.members || [])].sort((a, b) => b.xp - a.xp);
  const total = members.reduce((sum, m) => sum + (Number(m.xp) || 0), 0);
  const target = SQUAD_TARGET_PER_MEMBER * Math.max(members.length, 1);
  const claimed = (completions || []).some((c) => c.questId === squadQuestId(weekStart(today)));
  const reached = members.length >= 2 && total >= target;
  return { members, total, target, reached, claimed, share: Math.min(1, total / target) };
}

export function claimSquadBonus(today = localDay()) {
  const store = useAppStore.getState();
  const questId = squadQuestId(weekStart(today));
  if (store.completions.some((c) => c.questId === questId)) return false;
  store.addCompletion(completionForQuest({ id: questId, xp: SQUAD_BONUS_XP, title: 'Цель отряда' }));
  return true;
}
