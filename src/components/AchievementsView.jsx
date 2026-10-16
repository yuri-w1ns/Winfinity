import { useMemo, useState } from 'react';
import { CATEGORIES, TIERS, nearest, journal } from '../lib/achievements';

// «Журнал героя»: что ты уже сделал (с датами и цифрами) и что ближе всего.
// Состояния приходят из useAchievements: всё посчитано из журнала выполнений.

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'got', label: 'Получены' },
  { id: 'near', label: 'В процессе' },
];

const CARD = 'p-4 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)] bg-white/70';

const formatDate = (at) => {
  if (!at) return '';
  // День без времени ('2026-10-16') — полночь по местному времени, а не по UTC.
  const date = at.length === 10 ? new Date(`${at}T00:00:00`) : new Date(at);
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
};

function TierPips({ total, reached }) {
  if (total < 2) return null;
  return (
    <span className="flex items-center gap-1" aria-label={`Ступень ${reached} из ${total}`}>
      {TIERS.slice(0, total).map((tier, i) => (
        <span
          key={tier.name}
          title={tier.name}
          className={`w-2 h-2 rounded-full ${i < reached ? tier.className : 'bg-gray-300/80'}`}
        />
      ))}
    </span>
  );
}

function ProgressBar({ value, max }) {
  return (
    <div className="h-1.5 bg-gray-200/70 rounded-full overflow-hidden">
      <div className="h-full bg-[#0ABAB5] rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

function AchievementRow({ s }) {
  const hidden = s.secret && s.reached === 0;
  const done = s.next === null;
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        className={`w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center text-xl ${
          s.reached > 0 ? 'bg-[#0ABAB5]/15' : 'bg-gray-100'
        }`}
        aria-hidden="true"
      >
        {hidden ? '❔' : s.icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-semibold ${s.reached > 0 ? 'text-gray-800' : 'text-gray-600'}`}>
            {hidden ? '???' : s.title}
          </span>
          <TierPips total={s.tiers.length} reached={s.reached} />
          {done && <span className="ml-auto text-xs font-semibold text-[#088d89]">получено</span>}
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          {hidden ? s.hint : done ? s.fact(s.tiers[s.tiers.length - 1]) : s.goal(s.next)}
        </p>
        {!done && !hidden && s.next > 1 && (
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1"><ProgressBar value={s.value} max={s.next} /></div>
            <span className="text-xs font-medium text-gray-500 tabular-nums">{Math.min(s.value, s.next)}/{s.next}</span>
          </div>
        )}
      </div>
    </li>
  );
}

export default function AchievementsView({ states = [] }) {
  const [filter, setFilter] = useState('all');

  const totalTiers = states.reduce((sum, s) => sum + s.tiers.length, 0);
  const gotTiers = states.reduce((sum, s) => sum + s.reached, 0);
  const near = useMemo(() => nearest(states), [states]);
  const feed = useMemo(() => journal(states), [states]);

  const visible = states.filter((s) => {
    if (filter === 'got') return s.reached > 0;
    if (filter === 'near') return s.next !== null && !(s.secret && s.reached === 0);
    return true;
  });

  return (
    <div className="flex-1 h-full overflow-y-auto p-3 sm:p-6 custom-scrollbar">
      <div className="max-w-3xl mx-auto space-y-4 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-700 flex items-center gap-2">
            <span className="text-2xl sm:text-3xl">📜</span>
            Журнал героя
            <span className="text-base font-medium text-gray-500">· {gotTiers} из {totalTiers}</span>
          </h2>
          <div className="flex gap-1 p-1 rounded-xl bg-white/60" role="tablist" aria-label="Фильтр">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  filter === f.id ? 'bg-purple-600 text-white shadow' : 'text-gray-600 hover:bg-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ближайшие ступени: что сделать сегодня */}
        {near.length > 0 && filter === 'all' && (
          <section className={CARD} aria-label="Почти получено">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Почти получено</h3>
            <ul className="space-y-3">
              {near.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <span className="text-xl w-8 text-center" aria-hidden="true">{s.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <span className="text-sm font-medium text-gray-700 truncate">{s.title}</span>
                      <span className="text-xs text-gray-500 tabular-nums flex-shrink-0">
                        {s.value}/{s.next} · ещё {s.next - s.value}
                      </span>
                    </div>
                    <ProgressBar value={s.value} max={s.next} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Лента полученного по датам */}
        {feed.length > 0 && filter !== 'near' && (
          <section className={CARD} aria-label="Лента">
            <h3 className="text-sm font-semibold text-gray-700 mb-1">Лента</h3>
            <ol className="divide-y divide-gray-200/60">
              {feed.slice(0, 8).map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-14 flex-shrink-0 text-xs text-gray-500 tabular-nums">{formatDate(u.at)}</span>
                  <span aria-hidden="true">{u.achievement.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="font-semibold text-gray-800">{u.achievement.title}</span>
                    {u.achievement.tiers.length > 1 && (
                      <span className="text-gray-500"> · {TIERS[u.tier].name.toLowerCase()}</span>
                    )}
                    <span className="block sm:inline text-gray-500">
                      <span className="hidden sm:inline"> — </span>{u.achievement.fact(u.threshold)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {feed.length === 0 && filter !== 'near' && (
          <p className={`${CARD} text-sm text-gray-600`}>
            Тут будет лента твоих достижений. Выполни первое дело, и появится первая запись.
          </p>
        )}

        {/* Все достижения по категориям */}
        {CATEGORIES.map((cat) => {
          const list = visible.filter((s) => s.category === cat.id);
          if (!list.length) return null;
          return (
            <section key={cat.id} className={`${CARD} py-1`} aria-label={cat.label}>
              <h3 className="text-sm font-semibold text-gray-700 pt-3">{cat.label}</h3>
              <ul className="divide-y divide-gray-200/60">
                {list.map((s) => <AchievementRow key={s.id} s={s} />)}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
