import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { fetchDuoStatus, duoState, claimDuoBonus, myDuoCount, DUO_TARGET, DUO_BONUS_XP } from '../../lib/duo';
import { localDay } from '../../lib/gameRules';
import { showToast } from '../../lib/toast';
import { playSound } from '../../lib/sounds';
import { IconFriends } from '../Icons';

const REFRESH_MS = 2 * 60 * 1000;

// Парный квест на главной. Видна, только пока квест идёт или бонус ждёт:
// без напарника и после бонуса карточки нет, место не занимаем.
export default function DuoQuestCard() {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  const completions = useAppStore((s) => s.completions);
  const [status, setStatus] = useState(null);
  const day = localDay();
  const mine = myDuoCount(completions, day);
  const enabled = Boolean(user) && !isLocal;

  // Своё число берём из журнала сразу, у напарника — из базы: при входе, раз в 2 минуты
  // и когда сам что-то закрыл (вдруг напарник тоже).
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => fetchDuoStatus(day).then((s) => { if (alive) setStatus(s); }).catch(() => {});
    load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, REFRESH_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [enabled, day, mine]);

  const state = useMemo(() => duoState(status, completions, day), [status, completions, day]);
  if (!enabled || (state.stage !== 'active' && state.stage !== 'ready')) return null;

  const name = status.partner_name || 'Напарник';
  const claim = () => {
    if (claimDuoBonus(day)) {
      playSound('levelup');
      showToast({ message: `Парный квест закрыт: +${DUO_BONUS_XP} XP тебе и напарнику` });
    }
  };

  return (
    <section aria-label="Парный квест дня" className="mb-3 rounded-2xl border border-white/80 px-4 py-3 shadow-[0_2px_8px_rgba(0,0,0,0.04)]" style={{ background: 'rgb(var(--white) / 0.7)' }}>
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-xl flex items-center justify-center bg-sky-50 text-sky-600 flex-shrink-0" aria-hidden="true">
          <IconFriends className="w-6 h-6" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="text-sm font-semibold text-gray-800 truncate">Парный квест · {name}</p>
            <span className="ml-auto text-[11px] font-medium text-gray-500 flex-shrink-0">+{DUO_BONUS_XP} XP каждому</span>
          </div>
          {state.stage === 'ready' ? (
            <div className="mt-1 flex items-center gap-2">
              <p className="flex-1 text-xs text-emerald-700">Оба закрыли по {DUO_TARGET} дела. Забирай!</p>
              <button type="button" onClick={claim} className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow active:scale-95">
                Забрать +{DUO_BONUS_XP} XP
              </button>
            </div>
          ) : (
            <>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <Progress label="Ты" value={state.mine} />
                <Progress label={name} value={state.theirs} />
              </div>
              <p className="mt-1 text-[11px] text-gray-500">Каждый закрывает {DUO_TARGET} дела сегодня. Не подведи напарника.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Progress({ label, value }) {
  const done = Math.min(value, DUO_TARGET);
  return (
    <div className="min-w-0">
      <div className="flex justify-between text-[11px] text-gray-600">
        <span className="truncate">{label}</span>
        <span className="font-semibold tabular-nums">{done}/{DUO_TARGET}</span>
      </div>
      <div className="mt-0.5 h-1.5 rounded-full bg-gray-200/60 overflow-hidden">
        <div className={`h-full rounded-full transition-[width] duration-500 ${done >= DUO_TARGET ? 'bg-emerald-500' : 'bg-sky-500'}`} style={{ width: `${(done / DUO_TARGET) * 100}%` }} />
      </div>
    </div>
  );
}
