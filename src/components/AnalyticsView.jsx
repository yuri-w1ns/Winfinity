import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import BarChart from './analytics/BarChart';
import {
  periodDays, dailySeries, summarize, byWeekday, byHour, statTotals, habitStats, moodImpact, buildInsights,
  WEEKDAY_SHORT,
} from '../lib/analytics';
import { parseDay } from '../lib/gameRules';
import { moodEmoji } from '../data/moods';

const PERIODS = [
  { days: 7, label: '7 дней' },
  { days: 30, label: '30 дней' },
  { days: 90, label: '90 дней' },
];

const STATS = [
  { key: 'health', label: 'Здоровье', icon: '❤️', color: '#ef4444' },
  { key: 'strength', label: 'Сила', icon: '💪', color: '#f97316' },
  { key: 'mind', label: 'Разум', icon: '🧠', color: '#8b5cf6' },
  { key: 'success', label: 'Успех', icon: '🌟', color: '#eab308' },
];

const cardClass = 'p-4 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]';
const cardStyle = { background: 'rgba(255, 255, 255, 0.7)' };

const formatMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`);
const shortDate = (day) => {
  const d = parseDay(day);
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const one = (x) => x.toFixed(1).replace('.', ',');

function Card({ title, children, className = '' }) {
  return (
    <section className={`${cardClass} ${className}`} style={cardStyle}>
      {title && <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>}
      {children}
    </section>
  );
}

function Tile({ label, value, hint }) {
  return (
    <div className={cardClass} style={cardStyle}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-xl sm:text-2xl font-bold text-gray-800 mt-1 tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-gray-400 mt-0.5">{hint}</div>}
    </div>
  );
}

// Экран «Аналитика»: что сделано, где (характеристики), когда (дни и часы), почему (настроение).
export default function AnalyticsView() {
  const [period, setPeriod] = useState(30);
  const { tasks, goals, plans, completions, moods } = useAppStore(useShallow((s) => ({
    tasks: s.tasks, goals: s.goals, plans: s.plans, completions: s.completions, moods: s.moods,
  })));

  const data = useMemo(() => {
    const days = periodDays(period);
    const items = [...tasks, ...goals, ...plans];
    return {
      days,
      series: dailySeries(completions, days),
      summary: summarize(completions, moods, days),
      weekdays: byWeekday(completions, days),
      hours: byHour(completions, days),
      stats: statTotals(completions, days),
      habits: habitStats(items, completions, days),
      impact: moodImpact(completions, moods, days),
      insights: buildInsights({ completions, moods, items, days }),
      moodsByDay: new Map(moods.map((m) => [m.day, m])),
    };
  }, [period, tasks, goals, plans, completions, moods]);

  const { summary, impact } = data;
  const empty = summary.done === 0 && summary.focusMinutes === 0 && summary.moodDays === 0;
  const statMax = Math.max(1, ...Object.values(data.stats));
  const dayLabelEvery = period <= 7 ? 1 : period <= 30 ? 5 : 15;

  return (
    <div className="flex-1 h-full overflow-y-auto p-3 sm:p-6 custom-scrollbar">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-700 flex items-center gap-2">
            <span className="text-2xl sm:text-3xl">📊</span>
            Аналитика
          </h2>
          <div className="flex gap-1 p-1 rounded-xl bg-white/60" role="tablist" aria-label="Период">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                role="tab"
                aria-selected={period === p.days}
                onClick={() => setPeriod(p.days)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  period === p.days ? 'bg-purple-600 text-white shadow' : 'text-gray-600 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {empty ? (
          <Card>
            <p className="text-sm text-gray-500">
              За этот период пока пусто. Выполни пару задач, проведи фокус-сессию и отметь настроение — здесь появятся графики и выводы.
            </p>
          </Card>
        ) : (
          <>
            {/* Ключевые цифры */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Tile label="Опыт" value={`${summary.xp >= 0 ? '+' : ''}${summary.xp} XP`} hint={summary.penalties ? `штрафы: ${summary.penaltyXP} XP` : 'без штрафов'} />
              <Tile label="Сделано дел" value={summary.done} hint={`активных дней: ${summary.activeDays} из ${period}`} />
              <Tile label="Фокус" value={formatMinutes(summary.focusMinutes)} hint={summary.activeDays ? `в среднем ${Math.round(summary.focusMinutes / period)} мин/день` : null} />
              <Tile
                label="Настроение"
                value={summary.avgMood == null ? '—' : `${moodEmoji(Math.round(summary.avgMood))} ${one(summary.avgMood)}`}
                hint={`отмечено дней: ${summary.moodDays}`}
              />
            </div>

            {/* Почему: выводы */}
            {data.insights.length > 0 && (
              <Card title="💡 Выводы">
                <ul className="space-y-2">
                  {data.insights.map((ins) => (
                    <li key={ins.text} className="flex gap-2 text-sm text-gray-700">
                      <span className="flex-shrink-0">{ins.icon}</span>
                      <span>{ins.text}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {/* Что: опыт по дням */}
            <Card title="Опыт по дням">
              <BarChart
                ariaLabel="Опыт по дням"
                labelEvery={dayLabelEvery}
                data={data.series.map((d) => ({
                  key: d.day,
                  label: shortDate(d.day),
                  value: d.xp,
                  tooltip: `${shortDate(d.day)}: ${d.xp >= 0 ? '+' : ''}${d.xp} XP · дел ${d.done} · фокус ${d.focus} мин${d.penalty ? ` · штраф ${d.penalty}` : ''}`,
                }))}
              />
            </Card>

            {/* Когда */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card title="По дням недели">
                <BarChart
                  ariaLabel="Дела по дням недели"
                  height={110}
                  data={data.weekdays.map((w) => ({ key: w.label, label: w.label, value: w.count, tooltip: `${w.label}: ${w.count} дел` }))}
                />
              </Card>
              <Card title="По времени суток">
                <BarChart
                  ariaLabel="Дела по часам"
                  height={110}
                  labelEvery={3}
                  data={data.hours.map((h) => ({ key: h.hour, label: h.label, value: h.count, tooltip: `${h.hour}:00–${h.hour + 1}:00: ${h.count} дел` }))}
                />
              </Card>
            </div>

            {/* Где: характеристики */}
            <Card title="Куда шла прокачка">
              <div className="space-y-2.5">
                {STATS.map((st) => (
                  <div key={st.key} className="flex items-center gap-3">
                    <span className="w-24 text-sm text-gray-600 flex-shrink-0">{st.icon} {st.label}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-gray-200/70 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(data.stats[st.key] / statMax) * 100}%`, background: st.color }} />
                    </div>
                    <span className="w-10 text-right text-sm font-semibold text-gray-700 tabular-nums">+{data.stats[st.key]}</span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Привычки */}
              <Card title="Привычки">
                {data.habits.length === 0 ? (
                  <p className="text-sm text-gray-400">Привычек за период нет. Отметь у задачи «🔁 Привычка».</p>
                ) : (
                  <ul className="space-y-2.5">
                    {data.habits.map((hb) => (
                      <li key={hb.id}>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-700 truncate">{hb.icon} {hb.title}</span>
                          <span className="text-gray-500 tabular-nums flex-shrink-0 ml-2">{hb.done}/{hb.due} · {Math.round(hb.rate * 100)}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-200/70 overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${hb.rate >= 0.8 ? 'bg-green-500' : hb.rate >= 0.5 ? 'bg-amber-400' : 'bg-rose-400'}`}
                            style={{ width: `${hb.rate * 100}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Почему: настроение */}
              <Card title="Настроение и продуктивность">
                <div className="flex flex-wrap gap-1 mb-3" aria-label="Настроение по дням">
                  {data.days.slice(-Math.min(period, 30)).map((day) => {
                    const m = data.moodsByDay.get(day);
                    return (
                      <span key={day} title={`${shortDate(day)} (${WEEKDAY_SHORT[parseDay(day).getDay()]})${m ? `: ${m.note || ''}` : ': не отмечено'}`} className={`text-base ${m ? '' : 'opacity-20'}`}>
                        {m ? moodEmoji(m.mood) : '·'}
                      </span>
                    );
                  })}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-400">
                      <th className="text-left font-normal pb-1">Дни</th>
                      <th className="text-right font-normal pb-1">Дел в день</th>
                      <th className="text-right font-normal pb-1">Фокус в день</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-700">
                    {[
                      ['😄 Хорошее настроение', impact.goodMood],
                      ['😕 Плохое настроение', impact.badMood],
                      ['⚡ Высокая энергия', impact.highEnergy],
                      ['🪫 Низкая энергия', impact.lowEnergy],
                    ].map(([label, g]) => (
                      <tr key={label} className="border-t border-gray-200/60">
                        <td className="py-1.5">{label}</td>
                        <td className="text-right tabular-nums">{g ? one(g.done) : '—'}</td>
                        <td className="text-right tabular-nums">{g ? `${Math.round(g.focus)} мин` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-gray-400 mt-2">«—» — меньше двух таких дней за период.</p>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
