import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { takeCheers, cheersMessage, fetchFriends } from '../lib/friends';
import { fetchDuels, incomingDuels } from '../lib/duels';
import { fetchChallenges, challengeActions, takeChallengeBonus, CHALLENGE_BONUS_XP } from '../lib/challenges';
import { readJSON, writeJSON } from '../lib/localStore';
import { showToast } from '../lib/toast';
import { playSound } from '../lib/sounds';
import { supabase } from '../lib/supabaseClient';
import { joinLeague, leagueResult } from '../lib/leagues';
import { fetchSquad, squadProgress, claimSquadBonus, SQUAD_BONUS_XP } from '../lib/squads';
import { fetchReferrals, referralBonuses, claimReferralBonus, referralText } from '../lib/referrals';
import { weekStart } from '../lib/streak';
import { localDay } from '../lib/gameRules';

const DUELS_SEEN_KEY = 'winfinity_duels_seen';
const CHALLENGES_SEEN_KEY = 'winfinity_challenges_seen';
const LEAGUE_SEEN_KEY = 'winfinity_league_seen';
const SQUAD_INVITES_SEEN_KEY = 'winfinity_squad_invites_seen';

// Имена друзей нужны только для текста тоста, поэтому грузим их лениво.
const friendNames = async () => new Map((await fetchFriends()).map((f) => [f.id, f.name || 'Друг']));

// Новые вызовы на дуэль.
async function duelNotice(myId, names) {
  const seen = readJSON(DUELS_SEEN_KEY, {});
  const since = seen[myId] || new Date(Date.now() - 7 * 86400000).toISOString();
  const fresh = incomingDuels(await fetchDuels(), myId, since);
  writeJSON(DUELS_SEEN_KEY, { ...seen, [myId]: new Date().toISOString() });
  if (!fresh.length) return '';
  const who = (await names()).get(fresh[0].created_by) || 'Друг';
  return fresh.length === 1 ? `${who} вызывает тебя на дуэль недели ⚔️` : `${who} и ещё ${fresh.length - 1} вызывают тебя на дуэль ⚔️`;
}

// Испытания: новые мне, выполненные (забрать бонус).
// finished — id испытаний, которые база действительно закрыла.
async function challengeNotice(myId, list, names, finished = new Set()) {
  // Пока журнал не загружен, не знаем, какие бонусы уже забраны: не трогаем
  // (иначе повторный бонус, ошибка базы и лишний XP на экране).
  if (useAppStore.getState().loading) return '';
  // Отметка задачи могла ещё не долететь до базы — тогда finish_challenge ответит «нет».
  await useAppStore.getState().waitForSync();
  const { completions } = useAppStore.getState();
  const { incoming, toFinish, bonuses } = challengeActions(list, myId, completions);
  const parts = [];

  // Принятое испытание выполнено — сообщаем базе и забираем бонус.
  for (const ch of toFinish) {
    const { data } = await supabase.rpc('finish_challenge', { challenge: ch.id });
    if (!data) continue;
    finished.add(ch.id);
    if (takeChallengeBonus(ch)) parts.push(`Испытание «${ch.title}» выполнено: +${CHALLENGE_BONUS_XP} XP бонус`);
  }
  // Друг выполнил моё испытание — мне тоже бонус.
  for (const ch of bonuses) {
    if (!takeChallengeBonus(ch)) continue;
    if (ch.from_user === myId) parts.push(`${(await names()).get(ch.to_user) || 'Друг'} выполнил твоё испытание «${ch.title}»: +${CHALLENGE_BONUS_XP} XP`);
  }

  const seen = readJSON(CHALLENGES_SEEN_KEY, {});
  const known = new Set(seen[myId] || []);
  const fresh = incoming.filter((ch) => !known.has(ch.id));
  writeJSON(CHALLENGES_SEEN_KEY, { ...seen, [myId]: incoming.map((ch) => ch.id) });
  if (fresh.length) {
    const who = (await names()).get(fresh[0].from_user) || 'Друг';
    parts.push(fresh.length === 1 ? `${who} бросает тебе испытание: «${fresh[0].title}»` : `Новых испытаний: ${fresh.length}`);
  }
  return parts.join(' · ');
}

// Итог прошлой недели в лиге: один раз за неделю, когда тебя записали в новую группу.
// XP проверяет база: журнал при входе может быть ещё не загружен.
async function leagueNotice(myId) {
  const week = weekStart(localDay());
  const seen = readJSON(LEAGUE_SEEN_KEY, {});
  if (seen[myId] === week) return '';
  const info = await joinLeague();
  if (!info.joined) return '';
  writeJSON(LEAGUE_SEEN_KEY, { ...seen, [myId]: week });
  return leagueResult(info)?.text || '';
}

// Отряд: новые приглашения и бонус, когда цель недели взята (забираем сами).
async function squadNotice(myId) {
  const status = await fetchSquad();
  const parts = [];
  const seen = readJSON(SQUAD_INVITES_SEEN_KEY, {});
  const known = new Set(seen[myId] || []);
  const fresh = status.invites.filter((i) => !known.has(i.squad));
  writeJSON(SQUAD_INVITES_SEEN_KEY, { ...seen, [myId]: status.invites.map((i) => i.squad) });
  if (fresh.length) parts.push(`${fresh[0].from || 'Друг'} зовёт тебя в отряд «${fresh[0].name}»`);
  // Пока журнал не загружен, не знаем, забран ли бонус: не трогаем.
  if (status.squad && !useAppStore.getState().loading) {
    const p = squadProgress(status, useAppStore.getState().completions);
    if (p.reached && !p.claimed && claimSquadBonus()) parts.push(`Отряд «${status.squad.name}» взял цель недели: +${SQUAD_BONUS_XP} XP`);
  }
  return parts.join(' · ');
}

// Приглашённый друг сделал первые дела (или я сам, если меня пригласили) — забираем бонус.
async function referralNotice(myId) {
  const status = await fetchReferrals();
  // Пока журнал не загружен, не знаем, забран ли бонус: не трогаем.
  if (useAppStore.getState().loading) return '';
  return referralBonuses(status, myId, useAppStore.getState().completions)
    .filter(claimReferralBonus)
    .map(referralText)
    .join(' · ');
}

// События от друзей: огоньки, дуэли, испытания. Проверяем при входе, при возврате
// во вкладку (не чаще раза в минуту) и когда ты что-то выполнил — вдруг это испытание.
export function useFriendEvents() {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  const doneCount = useAppStore((s) => s.completions.length);
  const navigate = useNavigate();
  const challengesRef = useRef([]);
  const busyRef = useRef(false);

  const enabled = Boolean(user) && !isLocal;
  const myId = user?.id;

  useEffect(() => {
    if (!enabled) return undefined;
    let last = 0;
    let alive = true;
    const check = async () => {
      if (Date.now() - last < 60000 || busyRef.current) return;
      last = Date.now();
      busyRef.current = true;
      let cache = null;
      const names = async () => (cache ??= await friendNames().catch(() => new Map()));
      try {
        // Каждая часть сама по себе: если какой-то SQL не выполнен, остальное работает.
        const [cheers, duel, challenge, league, squad, referral] = await Promise.all([
          takeCheers().then(cheersMessage).catch(() => ''),
          duelNotice(myId, names).catch(() => ''),
          fetchChallenges()
            .then((list) => { challengesRef.current = list; return challengeNotice(myId, list, names); })
            .catch(() => ''),
          leagueNotice(myId).catch(() => ''),
          squadNotice(myId).catch(() => ''),
          referralNotice(myId).catch(() => ''),
        ]);
        const message = [referral, squad, league, challenge, duel, cheers].filter(Boolean).join(' · ');
        if (!alive || !message) return;
        playSound('remind');
        showToast({ message, actionText: 'К друзьям', onAction: () => navigate('/friends'), duration: 8000 });
      } finally {
        busyRef.current = false;
      }
    };
    check();
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [enabled, myId, navigate]);

  // Отметил задачу — если это принятое испытание, закрываем его сразу, без ожидания минуты.
  useEffect(() => {
    if (!enabled || !doneCount) return;
    const { completions } = useAppStore.getState();
    const { toFinish } = challengeActions(challengesRef.current, myId, completions);
    if (!toFinish.length || busyRef.current) return;
    busyRef.current = true;
    const finished = new Set();
    challengeNotice(myId, challengesRef.current, async () => new Map(), finished)
      .then((message) => {
        // «Готово» — только то, что база подтвердила; остальное попробуем ещё раз.
        challengesRef.current = challengesRef.current.map((ch) => (finished.has(ch.id) ? { ...ch, status: 'done' } : ch));
        if (message) showToast({ message, duration: 6000 });
      })
      .catch(() => {})
      .finally(() => { busyRef.current = false; });
  }, [enabled, myId, doneCount]);
}
