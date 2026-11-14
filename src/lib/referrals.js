import { supabase } from './supabaseClient';
import { useAppStore } from '../store/useAppStore';
import { completionForQuest } from './completions';

// Награда за приглашённого друга (supabase/referrals.sql).
// Новичок пришёл по твоему коду и сделал первые REFERRAL_TARGET дел — тебе бонус, ему тоже.
// Бонус проверяет база, клиент только просит.
export const REFERRAL_TARGET = 3;
export const REFERRAL_INVITER_XP = 100;
export const REFERRAL_INVITEE_XP = 50;

export const referralQuestId = (inviteeId) => `invite:${inviteeId}`;

const EMPTY = { invited: [], inviter: null };

export async function fetchReferrals() {
  const { data, error } = await supabase.rpc('referral_status');
  if (error) throw error;
  return { ...EMPTY, ...(data || {}) };
}

// Какие бонусы можно забрать сейчас. Чистая функция — проверяется тестом.
// → [{ questId, xp, title, kind: 'inviter' | 'invitee', name }]
export function referralBonuses(status, myId, completions) {
  const taken = new Set((completions || []).filter((c) => c.questId).map((c) => c.questId));
  const out = [];
  for (const f of status?.invited || []) {
    const questId = referralQuestId(f.id);
    if (f.deeds >= REFERRAL_TARGET && !taken.has(questId)) {
      out.push({ questId, xp: REFERRAL_INVITER_XP, kind: 'inviter', name: f.name || 'Друг', title: `Приглашённый друг: ${f.name || 'друг'}` });
    }
  }
  const inv = status?.inviter;
  if (inv && myId) {
    const questId = referralQuestId(myId);
    if (inv.deeds >= REFERRAL_TARGET && !taken.has(questId)) {
      out.push({ questId, xp: REFERRAL_INVITEE_XP, kind: 'invitee', name: inv.name || 'Друг', title: 'Бонус новичка за приглашение' });
    }
  }
  return out;
}

// Забрать бонус: запись в журнал, база проверит и сама решит, сколько XP дать.
export function claimReferralBonus(bonus) {
  const store = useAppStore.getState();
  if (store.completions.some((c) => c.questId === bonus.questId)) return false;
  store.addCompletion(completionForQuest({ id: bonus.questId, xp: bonus.xp, title: bonus.title }));
  return true;
}

export const referralText = (b) => (b.kind === 'inviter'
  ? `${b.name}: первые ${REFERRAL_TARGET} дела по твоему приглашению. Тебе +${b.xp} XP`
  : `Первые ${REFERRAL_TARGET} дела готовы: +${b.xp} XP за приглашение от ${b.name}`);
