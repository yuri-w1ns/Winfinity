import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { takeCheers, cheersMessage, fetchFriends } from '../lib/friends';
import { fetchDuels, incomingDuels } from '../lib/duels';
import { readJSON, writeJSON } from '../lib/localStore';
import { showToast } from '../lib/toast';
import { playSound } from '../lib/sounds';

const DUELS_SEEN_KEY = 'winfinity_duels_seen';

// Новые вызовы на дуэль: имя вызвавшего берём из ленты друзей (нужна только когда вызов есть).
async function duelNotice(myId) {
  const seen = readJSON(DUELS_SEEN_KEY, {});
  const since = seen[myId] || new Date(Date.now() - 7 * 86400000).toISOString();
  const fresh = incomingDuels(await fetchDuels(), myId, since);
  writeJSON(DUELS_SEEN_KEY, { ...seen, [myId]: new Date().toISOString() });
  if (!fresh.length) return '';
  const names = new Map((await fetchFriends()).map((f) => [f.id, f.name || 'Друг']));
  const who = names.get(fresh[0].created_by) || 'Друг';
  return fresh.length === 1 ? `${who} вызывает тебя на дуэль недели ⚔️` : `${who} и ещё ${fresh.length - 1} вызывают тебя на дуэль ⚔️`;
}

// Огоньки и вызовы от друзей: забираем при входе и когда возвращаешься во вкладку.
// Не чаще раза в минуту, чтобы не дёргать базу на каждое переключение окон.
export function useCheers() {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || isLocal) return undefined;
    let last = 0;
    let alive = true;
    const check = async () => {
      if (Date.now() - last < 60000) return;
      last = Date.now();
      // Каждая часть сама по себе: если duels.sql не выполнен, огоньки всё равно приходят.
      const [cheers, duel] = await Promise.all([
        takeCheers().then(cheersMessage).catch(() => ''),
        duelNotice(user.id).catch(() => ''),
      ]);
      const message = [duel, cheers].filter(Boolean).join(' · ');
      if (!alive || !message) return;
      playSound('remind');
      showToast({ message, actionText: 'К друзьям', onAction: () => navigate('/friends'), duration: 7000 });
    };
    check();
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [user, isLocal, navigate]);
}
