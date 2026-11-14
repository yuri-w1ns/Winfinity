import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import Avatar from './ui/Avatar';
import { IconTrophy } from './Icons';
import { plural } from '../lib/plural';
import {
  joinLeague, fetchLeagueBoard, leagueWeekXp, leagueMove, leagueName, leagueResult, daysLeftInWeek,
  LEAGUES, LEAGUE_DAILY_CAP, LEAGUE_GROUP_SIZE,
} from '../lib/leagues';

const TOP = 3; // свёрнутый вид: тройка лидеров и ты с соседями

// Лига недели: твоя группа до 30 человек, зоны повышения и вылета.
// Если leagues.sql ещё не выполнен, карточки просто нет.
export default function LeagueCard({ className, style }) {
  const completions = useAppStore((s) => s.completions);
  const myXp = useMemo(() => leagueWeekXp(completions), [completions]);
  const [state, setState] = useState({ status: 'loading', info: null, board: [] });
  const [showAll, setShowAll] = useState(false);

  // Перезапрашиваем при каждом выполненном деле: место в группе могло измениться.
  useEffect(() => {
    let alive = true;
    joinLeague()
      .then(async (info) => {
        const board = info.joined ? await fetchLeagueBoard() : [];
        if (alive) setState({ status: 'ready', info, board });
      })
      .catch(() => { if (alive) setState({ status: 'off', info: null, board: [] }); });
    return () => { alive = false; };
  }, [myXp]);

  if (state.status === 'off') return null;
  if (state.status === 'loading') {
    return <section className={className} style={style} aria-busy="true"><div className="h-20 rounded-xl skeleton" /></section>;
  }

  const { info, board } = state;
  const days = daysLeftInWeek();
  const daysText = `${days} ${plural(days, 'день', 'дня', 'дней')}`;

  if (!info.joined) {
    return (
      <section className={className} style={style} aria-label="Лига недели">
        <Header tier={null} />
        <p className="mt-2 text-sm text-gray-600">
          Сделай первое дело на этой неделе, и попадёшь в группу до {LEAGUE_GROUP_SIZE} человек.
          Лучшие к воскресенью поднимаются в лигу выше.
        </p>
      </section>
    );
  }

  const me = board.find((r) => r.me);
  const size = board.length;
  const result = leagueResult(info);
  const rows = showAll ? board : board.filter((r) => r.rank <= TOP || (me && Math.abs(r.rank - me.rank) <= 1));

  return (
    <section className={className} style={style} aria-label="Лига недели">
      <Header tier={info.tier} right={me ? `ты ${me.rank}-й из ${size} · ещё ${daysText}` : `ещё ${daysText}`} />
      {result && (
        <p className={`mt-2 text-xs font-medium ${result.move > 0 ? 'text-emerald-700' : result.move < 0 ? 'text-red-600' : 'text-gray-600'}`}>
          {result.text}
        </p>
      )}

      <ol className="mt-2 space-y-0.5">
        {rows.map((r, i) => {
          const move = leagueMove(r.rank, size, r.xp, info.tier);
          const gap = i > 0 && rows[i - 1].rank !== r.rank - 1;
          return (
            <li key={r.id}>
              {gap && <div className="py-0.5 text-center text-[11px] text-gray-400" aria-hidden="true">···</div>}
              <div className={`flex items-center gap-2.5 px-2 py-1 rounded-lg ${r.me ? 'bg-brand-500/10' : ''}`}>
                <span
                  className={`w-1 self-stretch rounded-full ${move > 0 ? 'bg-emerald-500' : move < 0 ? 'bg-red-400' : 'bg-transparent'}`}
                  aria-hidden="true"
                />
                <span className="w-5 text-right text-xs font-bold text-gray-500 tabular-nums">{r.rank}</span>
                {r.bot ? (
                  <span className="w-6 h-6 flex-shrink-0 rounded-full bg-gray-300/70 text-gray-600 text-[10px] font-bold flex items-center justify-center" aria-hidden="true">
                    {r.name?.[0] || 'Б'}
                  </span>
                ) : (
                  <Avatar src={r.avatar} name={r.name} className="w-6 h-6 flex-shrink-0" textClassName="text-[10px]" />
                )}
                <span className={`flex-1 min-w-0 truncate text-sm ${r.me ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                  {r.me ? 'Ты' : r.name || 'Игрок'}
                  {r.bot && <span className="ml-1.5 px-1 py-px rounded bg-gray-200/80 text-[10px] font-medium text-gray-500 align-middle">бот</span>}
                </span>
                <span className="text-sm font-semibold text-gray-800 tabular-nums">{r.xp} XP</span>
              </div>
            </li>
          );
        })}
      </ol>

      {me && <Goal me={me} board={board} tier={info.tier} />}

      {size > rows.length && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-1 text-xs font-medium text-brand-700 hover:text-brand-800">
          Показать всю группу ({size})
        </button>
      )}

      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-gray-500">
        {info.tier < LEAGUES.length - 1 && <span><Dot className="bg-emerald-500" />поднимутся в «{leagueName(info.tier + 1)}»</span>}
        {info.tier > 0 && <span><Dot className="bg-red-400" />опустятся</span>}
        <span>в зачёт до {LEAGUE_DAILY_CAP} XP в день</span>
        {board.some((r) => r.bot) && <span>пока людей мало, группу добирают боты</span>}
      </p>
    </section>
  );
}

// Одна цель на сейчас: сколько XP до зоны повышения или до безопасного места.
function Goal({ me, board, tier }) {
  const size = board.length;
  const move = leagueMove(me.rank, size, me.xp, tier);
  const xpAt = (rank) => board.find((r) => r.rank === rank)?.xp ?? 0;
  let text = '';
  let tone = 'text-gray-600';
  if (move > 0) {
    text = `Ты в зоне повышения. Держись до воскресенья`;
    tone = 'text-emerald-700';
  } else if (move < 0) {
    const safe = size - Math.min(5, Math.floor(size / 3));
    text = me.xp <= 0 ? 'Сделай хоть одно дело, иначе опустишься' : `Ты в зоне вылета. +${xpAt(safe) - me.xp + 1} XP, и ты в безопасности`;
    tone = 'text-red-600';
  } else if (tier < LEAGUES.length - 1) {
    const up = Math.min(5, Math.ceil(size / 3));
    text = `+${xpAt(up) - me.xp + 1} XP до зоны повышения`;
  }
  if (!text) return null;
  return <p className={`mt-2 text-xs font-semibold ${tone}`}>{text}</p>;
}

function Header({ tier, right }) {
  return (
    <div className="flex items-center gap-2">
      <IconTrophy className="w-4 h-4 text-gray-500" />
      <h2 className="text-sm font-semibold text-gray-700">Лига недели</h2>
      {tier != null && <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${LEAGUES[tier].badge}`}>{leagueName(tier)}</span>}
      {right && <span className="ml-auto text-[11px] text-gray-500 text-right">{right}</span>}
    </div>
  );
}

const Dot = ({ className }) => <span className={`inline-block w-1.5 h-1.5 mr-1 rounded-full align-middle ${className}`} aria-hidden="true" />;
