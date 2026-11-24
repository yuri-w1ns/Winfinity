import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import Avatar from './ui/Avatar';
import { IconFriends } from './Icons';
import { showToast } from '../lib/toast';
import { playSound } from '../lib/sounds';
import { confirmDialog } from '../lib/dialog';
import { friendError } from '../lib/friends';
import {
  createSquad, answerSquadInvite, leaveSquad, squadProgress, claimSquadBonus,
  SQUAD_MAX, SQUAD_TARGET_PER_MEMBER, SQUAD_BONUS_XP, SQUAD_NAME_MAX,
} from '../lib/squads';

// Отряд: до 5 друзей и одна общая цель на неделю.
// status === null — этот этап schema.sql не применён (или ещё грузится), карточки нет.
export default function SquadCard({ status, userId, onChange, className, style }) {
  const completions = useAppStore((s) => s.completions);
  if (!status) return null;
  return (
    <section className={className} style={style} aria-label="Отряд">
      {status.squad
        ? <MySquad status={status} userId={userId} completions={completions} onChange={onChange} />
        : <NoSquad status={status} onChange={onChange} />}
    </section>
  );
}

function Title({ children, right }) {
  return (
    <div className="flex items-center gap-2">
      <IconFriends className="w-4 h-4 text-gray-500" />
      <h2 className="text-sm font-semibold text-gray-700 truncate">{children}</h2>
      {right && <span className="ml-auto text-[11px] text-gray-500 flex-shrink-0">{right}</span>}
    </div>
  );
}

function NoSquad({ status, onChange }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn, okMessage) => {
    setBusy(true);
    try {
      await fn();
      if (okMessage) showToast({ message: okMessage });
      await onChange();
    } catch (err) {
      showToast({ message: friendError(err) });
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    run(() => createSquad(name), `Отряд «${name.trim()}» создан. Зови друзей кнопкой «В отряд» ниже`);
  };

  return (
    <>
      <Title>Отряд</Title>
      {status.invites.map((inv) => (
        <div key={inv.squad} className="mt-2 flex items-center gap-2 p-2.5 rounded-xl bg-sky-50/80">
          <p className="flex-1 min-w-0 text-sm text-gray-700">
            <b>{inv.from || 'Друг'}</b> зовёт в отряд «{inv.name}»
          </p>
          <button type="button" disabled={busy} onClick={() => run(() => answerSquadInvite(inv.squad, false))}
            className="text-xs text-gray-500 hover:text-gray-700 px-1.5">Нет</button>
          <button type="button" disabled={busy} onClick={() => run(() => answerSquadInvite(inv.squad, true), `Ты в отряде «${inv.name}» 🤝`)}
            className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold shadow disabled:opacity-50">Вступить</button>
        </div>
      ))}
      <p className="mt-2 text-sm text-gray-600">
        Собери до {SQUAD_MAX} друзей. Вместе набирайте по {SQUAD_TARGET_PER_MEMBER} XP на каждого за неделю, и каждый получит +{SQUAD_BONUS_XP} XP.
      </p>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={SQUAD_NAME_MAX}
          placeholder="Название, например «Волки»"
          aria-label="Название отряда"
          className="flex-1 min-w-0 px-3 py-2 text-base sm:text-sm bg-white/80 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400"
        />
        <button type="submit" disabled={busy || !name.trim()}
          className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold shadow disabled:opacity-50">
          Создать
        </button>
      </form>
    </>
  );
}

function MySquad({ status, userId, completions, onChange }) {
  const p = squadProgress(status, completions);
  const alone = p.members.length < 2;

  const claim = () => {
    if (claimSquadBonus()) {
      playSound('levelup');
      showToast({ message: `Цель отряда взята: +${SQUAD_BONUS_XP} XP` });
    }
  };

  const leave = async () => {
    const ok = await confirmDialog({
      title: `Выйти из отряда «${status.squad.name}»?`,
      message: 'Вернуться можно только по новому приглашению.',
      confirmText: 'Выйти',
      danger: true,
    });
    if (!ok) return;
    try {
      await leaveSquad();
      await onChange();
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  return (
    <>
      <Title right={`${p.members.length} из ${SQUAD_MAX}`}>Отряд «{status.squad.name}»</Title>

      <div className="mt-3 flex items-baseline justify-between text-xs">
        <span className="font-medium text-gray-600">Цель недели</span>
        <span className="font-semibold text-gray-800 tabular-nums">{p.total} / {p.target} XP</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-gray-200/60 overflow-hidden" role="progressbar"
        aria-valuemin={0} aria-valuemax={p.target} aria-valuenow={p.total} aria-label="Цель отряда">
        <div className={`h-full rounded-full transition-[width] duration-700 ${p.reached ? 'bg-emerald-500' : 'bg-brand-500'}`}
          style={{ width: `${p.share * 100}%` }} />
      </div>

      {p.reached && !p.claimed && (
        <div className="mt-2 flex items-center gap-2">
          <p className="flex-1 text-xs font-medium text-emerald-700">Цель взята всем отрядом!</p>
          <button type="button" onClick={claim}
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow active:scale-95">
            Забрать +{SQUAD_BONUS_XP} XP
          </button>
        </div>
      )}
      {p.claimed && <p className="mt-2 text-xs font-medium text-emerald-700">Бонус недели забран ✓ В понедельник новая цель.</p>}
      {alone && <p className="mt-2 text-xs text-gray-500">Цель начнёт считаться, когда в отряде будет хотя бы двое. Позови друга кнопкой «В отряд» в списке ниже.</p>}

      <ul className="mt-3 space-y-1">
        {p.members.map((m) => (
          <li key={m.id} className="flex items-center gap-2.5">
            <Avatar src={m.avatar} name={m.name} className="w-6 h-6 flex-shrink-0" textClassName="text-[10px]" />
            <span className={`flex-1 min-w-0 truncate text-sm ${m.id === userId ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
              {m.id === userId ? 'Ты' : m.name || 'Друг'}
              {m.id === status.squad.owner && <span className="ml-1 text-[11px] font-normal text-gray-500">капитан</span>}
            </span>
            <span className="text-sm font-semibold text-gray-800 tabular-nums">{m.xp} XP</span>
          </li>
        ))}
      </ul>

      <button type="button" onClick={leave} className="mt-2 text-[11px] text-gray-500 hover:text-red-600">выйти из отряда</button>
    </>
  );
}
