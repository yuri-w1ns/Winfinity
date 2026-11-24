import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useWeekSummaryStore } from '../lib/weekSummaryStore';
import { weekSummary, summaryWeekFor, friendsWeek } from '../lib/weekSummary';
import { fetchFriends } from '../lib/friends';
import { fetchDuels, duelScore } from '../lib/duels';
import { shareWeekCard } from '../lib/shareCard';
import { showToast } from '../lib/toast';
import { readJSON, writeJSON } from '../lib/localStore';
import { parseDay } from '../lib/gameRules';
import { plural } from '../lib/plural';
import Modal from './ui/Modal';
import Mascot from './onboarding/Mascot';

const SEEN_KEY = 'winfinity_week_summary_seen';

const fmt = (day) => parseDay(day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

function Stat({ value, label }) {
  return (
    <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
      <p className="text-xl font-extrabold text-gray-800">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

// Итоги недели: в воскресенье (и в понедельник, если пропустил) показываются сами,
// а из аналитики их можно открыть в любой день.
export default function WeeklySummary() {
  const ready = useAppStore((s) => !s.loading && Boolean(s.user) && s.onboarded === true);
  const completions = useAppStore((s) => s.completions);
  const { start, open, close } = useWeekSummaryStore();

  useEffect(() => {
    if (!ready) return undefined;
    const week = summaryWeekFor();
    if (!week || readJSON(SEEN_KEY, null) === week) return undefined;
    const s = weekSummary(useAppStore.getState().completions, week);
    if (s.xp <= 0 && s.done === 0) return undefined;
    // Небольшая пауза, чтобы не перекрыть отчёт о пропусках и вопрос про настроение.
    const t = setTimeout(() => {
      if (document.querySelector('[role="dialog"]')) return;
      writeJSON(SEEN_KEY, week);
      open(week);
    }, 4000);
    return () => clearTimeout(t);
  }, [ready, open]);

  const s = useMemo(() => (start ? weekSummary(completions, start) : null), [completions, start]);
  const friends = useFriendsWeek(start, s?.xp ?? 0);
  const userName = useAppStore((st) => st.userName);
  const [sharing, setSharing] = useState(false);
  if (!s) return null;

  const share = async () => {
    setSharing(true);
    try {
      const result = await shareWeekCard(s, { name: userName, friends });
      if (result === 'downloaded') showToast({ message: 'Картинка сохранена. Выложи её в сторис и отметь друзей' });
    } catch {
      showToast({ message: 'Не получилось сделать картинку. Попробуй ещё раз.' });
    } finally {
      setSharing(false);
    }
  };

  const diff = s.xp - s.prevXp;
  const verdict = s.xp === 0
    ? 'Неделя вышла тихой. Ничего страшного: начни с одного маленького дела завтра.'
    : diff > 0 && s.prevXp > 0
      ? `На ${diff} XP больше, чем на прошлой неделе. Ты растёшь!`
      : diff < 0
        ? `На ${-diff} XP меньше прошлой недели. Бывает: держи серию, и всё вернётся.`
        : 'Хорошая неделя. Продолжай в том же темпе!';

  return (
    <Modal onClose={close} label="Итоги недели" className="w-full max-w-md p-6 rounded-3xl bg-white/[0.97] border border-white shadow-[0_25px_70px_rgba(0,0,0,0.3)]">
      <div className="flex items-center gap-3">
        <Mascot mood="happy" className="w-14 h-14 flex-shrink-0" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Итоги недели</p>
          <h2 className="text-lg font-semibold text-gray-800">{fmt(s.start)} – {fmt(s.end)}</h2>
        </div>
      </div>
      <p className="mt-3 text-sm text-gray-600">{verdict}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat value={`+${s.xp} XP`} label="опыта" />
        <Stat value={s.done} label={plural(s.done, 'дело сделано', 'дела сделано', 'дел сделано')} />
        <Stat value={`${s.focusMinutes} мин`} label="фокуса" />
        <Stat value={`${s.activeDays} / 7`} label="активных дней" />
      </div>
      {(s.bestDay || s.topStat) && (
        <ul className="mt-4 space-y-1.5 text-sm text-gray-700">
          {s.bestDay && <li>🏆 Лучший день: <b>{s.bestDay.name}</b>, +{s.bestDay.xp} XP</li>}
          {s.topStat && <li>📈 Больше всего прокачал: <b>{s.topStat.name}</b> (+{s.topStat.gain})</li>}
        </ul>
      )}
      <FriendsWeek view={friends} />
      <div className="mt-6 grid grid-cols-2 gap-2">
        <button type="button" onClick={share} disabled={sharing || s.xp <= 0}
          className="py-3 rounded-xl text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 disabled:opacity-50 transition-colors">
          {sharing ? 'Рисую…' : 'Поделиться'}
        </button>
        <button type="button" onClick={close} className="py-3 rounded-xl text-sm font-semibold text-white bg-brand-500 hover:bg-brand-500/90 transition-colors">
          Погнали дальше
        </button>
      </div>
    </Modal>
  );
}

// Неделя с друзьями: тройка лидеров с тобой, твоё место и итог дуэли недели.
// Только с аккаунтом и если есть друзья; если этот этап schema.sql не применён — null.
function useFriendsWeek(start, myXp) {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  const completions = useAppStore((s) => s.completions);
  const [data, setData] = useState(null);
  const enabled = Boolean(user) && !isLocal && Boolean(start);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    Promise.all([fetchFriends(), fetchDuels().catch(() => [])])
      .then(([rows, duels]) => { if (alive) setData({ rows, duels }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [enabled, start]);

  const view = useMemo(() => {
    if (!start || !data?.rows?.length) return null;
    const week = friendsWeek(data.rows, myXp, start);
    const duel = data.duels.find((d) => d.week === start);
    let duelLine = null;
    if (duel) {
      const friendId = duel.user_a === user.id ? duel.user_b : duel.user_a;
      const friend = data.rows.find((r) => r.id === friendId);
      if (friend) {
        const score = duelScore(start, completions, friend.activity || []);
        const verdict = !score.finished ? 'ещё идёт' : score.lead === 'me' ? 'победа' : score.lead === 'them' ? 'поражение' : 'ничья';
        duelLine = `⚔️ Дуэль с ${friend.name || 'другом'}: ${verdict}, ${score.me} : ${score.them}`;
      }
    }
    return { ...week, duelLine };
  }, [data, myXp, start, completions, user]);
  return view;
}

function FriendsWeek({ view }) {
  if (!view) return null;
  const top = view.list.filter((r, i) => i < 3 || r.me);
  const headline = view.place === 1
    ? `Ты лучший среди друзей на этой неделе 👑`
    : `${view.place}-е место среди ${view.friends + 1}. Обогнал ${view.beaten} из ${view.friends}`;

  return (
    <div className="mt-4 p-3 rounded-2xl bg-gray-50 border border-gray-100">
      <p className="text-xs font-semibold text-gray-500">С друзьями</p>
      <p className="mt-0.5 text-sm font-semibold text-gray-800">{headline}</p>
      <ol className="mt-2 space-y-1">
        {top.map((r) => (
          <li key={r.id} className={`flex items-center gap-2 text-sm ${r.me ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
            <span className="w-5 text-right text-xs text-gray-500 tabular-nums">{view.list.indexOf(r) + 1}</span>
            <span className="flex-1 min-w-0 truncate">{r.name}</span>
            <span className="tabular-nums">{r.xp} XP</span>
          </li>
        ))}
      </ol>
      {view.duelLine && <p className="mt-2 text-xs font-medium text-gray-600">{view.duelLine}</p>}
    </div>
  );
}
