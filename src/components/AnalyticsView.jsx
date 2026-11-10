import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import BarChart from './analytics/BarChart';
import MoodChart from './analytics/MoodChart';
import DayCard from './analytics/DayCard';
import ActivityHeatmap from './analytics/ActivityHeatmap';
import MoodModal from './tasks/MoodModal';
import {
  periodDays, dailySeries, summarize, byWeekday, byHour, statTotals, habitStats, moodImpact, buildInsights, dayDetails,
  WEEKDAY_SHORT,
} from '../lib/analytics';
import { parseDay, localDay } from '../lib/gameRules';
import { moodEmoji } from '../data/moods';
import { STATS } from '../data/stats';
import { plural } from '../lib/plural';
import { weekStart } from '../lib/weekSummary';
import { useWeekSummaryStore } from '../lib/weekSummaryStore';

const PERIODS = [
  { days: 7, label: '7 дней' },
  { days: 30, label: '30 дней' },
  { days: 90, label: '90 дней' },
];

const cardClass = 'p-4 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]';
const cardStyle = { background: 'rgb(var(--white) / 0.7)' };

const formatMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`);
const shortDate = (day) => {
  const d = parseDay(day);
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const WEEKDAY_SHORT_OF = (day) => WEEKDAY_SHORT[parseDay(day).getDay()];
const one = (x) => x.toFixed(1).replace('.', ',');

function Card({ title, children, className = '' }) {
  return (
    <section className={`${cardClass} ${className}`} style={className.includes('bg-') ? undefined : cardStyle}>
      {title && <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>}
      {children}
    </section>
  );
}

function Tile({ icon, tone, label, value, hint }) {
  return (
    <div className={`${cardClass} flex flex-col`} style={cardStyle}>
      <div className="flex items-center gap-2">
        <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${tone} text-white flex items-center justify-center text-sm shadow-sm`}>{icon}</span>
        <span className="text-xs font-medium text-gray-500">{label}</span>
      </div>
      <div className="text-xl sm:text-2xl font-bold text-gray-800 mt-2 tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-gray-500 mt-0.5">{hint}</div>}
    </div>
  );
}

// Экран «Аналитика»: что сделано, где (характеристики), когда (дни и часы), почему (настроение).
export default function AnalyticsView() {
  const openWeek = useWeekSummaryStore((s) => s.open);
  const [period, setPeriod] = useState(30);
  const today = localDay();
  const [selectedDay, setSelectedDay] = useState(today);
  const [editingMood, setEditingMood] = useState(false);
  const { tasks, goals, completions, moods, setMood } = useAppStore(useShallow((s) => ({
    tasks: s.tasks, goals: s.goals, completions: s.completions, moods: s.moods, setMood: s.setMood,
  })));

  const data = useMemo(() => {
    const days = periodDays(period);
    const items = [...tasks, ...goals];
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
  }, [period, tasks, goals, completions, moods]);

  // На графике настроения — не больше 30 дней, иначе точки не нажать пальцем.
  const moodDays = data.days.slice(-Math.min(period, 30));
  const day = moodDays.includes(selectedDay) ? selectedDay : today;
  const details = useMemo(
    () => dayDetails({ day, completions, items: [...tasks, ...goals], moods, today }),
    [day, completions, tasks, goals, moods, today],
  );

  const { summary, impact } = data;
  const empty = summary.done === 0 && summary.focusMinutes === 0;
  const statMax = Math.max(1, ...Object.values(data.stats));
  const dayLabelEvery = period <= 7 ? 1 : period <= 30 ? 5 : 15;

  return (
    <div className="flex-1 h-full overflow-y-auto scroll-fade p-3 sm:p-6 custom-scrollbar">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openWeek(weekStart(localDay()))}
            className="px-3.5 py-2 rounded-2xl text-sm font-semibold text-brand-700 bg-white/70 hover:bg-white border border-white/80 shadow-sm transition-colors"
          >
            🏆 Итоги недели
          </button>
          <div className="flex gap-1 p-1 rounded-2xl bg-white/70 border border-white/80 shadow-sm" role="tablist" aria-label="Период">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                type="button"
                role="tab"
                aria-selected={period === p.days}
                onClick={() => setPeriod(p.days)}
                className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                  period === p.days ? 'bg-brand-500 text-white shadow' : 'text-gray-600 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Год квадратиками, как на GitHub: не рвать серию */}
        <Card>
          <ActivityHeatmap completions={completions} today={today} />
        </Card>

        {/* Настроение: график по дням, по нажатию — разбор дня */}
        <Card>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700">💭 Настроение</h3>
            <span className="text-[11px] text-gray-500">нажми на день</span>
          </div>
          <MoodChart
            days={moodDays}
            moodsByDay={data.moodsByDay}
            selected={day}
            onSelect={setSelectedDay}
            labelEvery={moodDays.length <= 7 ? 1 : 5}
            formatLabel={(d) => (moodDays.length <= 7 ? WEEKDAY_SHORT_OF(d) : shortDate(d))}
          />
          <div className="border-t border-gray-200/70 mt-4 pt-4">
            <DayCard details={details} isToday={day === today} onEditMood={() => setEditingMood(true)} />
          </div>
        </Card>

        {editingMood && (
          <MoodModal
            initial={details.mood}
            title={day === today ? undefined : 'Настроение в этот день'}
            onClose={() => setEditingMood(false)}
            onSave={({ mood, energy, note }) => { setMood({ day, mood, energy, note }); setEditingMood(false); }}
          />
        )}

        {empty ? (
          <Card>
            <p className="text-sm text-gray-500">
              Дел за этот период пока нет. Выполни пару задач или проведи фокус-сессию — здесь появятся графики и выводы.
            </p>
          </Card>
        ) : (
          <>
            {/* Ключевые цифры за весь период (карточка выше — только выбранный день) */}
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 px-1 -mb-1">
              За {period} {plural(period, 'день', 'дня', 'дней')}
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Tile icon="⭐" tone="from-brand-400 to-brand-500" label="Опыт" value={`${summary.xp >= 0 ? '+' : ''}${summary.xp} XP`} hint={summary.penalties ? `штрафы: ${summary.penaltyXP} XP` : 'без штрафов'} />
              <Tile icon="✓" tone="from-emerald-400 to-teal-500" label="Сделано дел" value={summary.done} hint={`активных дней: ${summary.activeDays} из ${period}`} />
              <Tile icon="⏱" tone="from-sky-400 to-blue-500" label="Фокус" value={formatMinutes(summary.focusMinutes)} hint={summary.activeDays ? `в среднем ${Math.round(summary.focusMinutes / period)} мин/день` : null} />
              <Tile
                icon="💭"
                tone="from-pink-400 to-rose-500"
                label="Настроение"
                value={summary.avgMood == null ? '—' : `${moodEmoji(Math.round(summary.avgMood))} ${one(summary.avgMood)}`}
                hint={`отмечено дней: ${summary.moodDays}`}
              />
            </div>

            {/* Почему: выводы */}
            {data.insights.length > 0 && (
              <Card title="💡 Выводы" className="bg-gradient-to-br from-amber-50/80 to-white/70">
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
                  <div key={st.id} className="flex items-center gap-3">
                    <span className="w-24 text-sm text-gray-600 flex-shrink-0">{st.icon} {st.label}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-gray-200/70 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(data.stats[st.id] / statMax) * 100}%`, background: st.hex }} />
                    </div>
                    <span className="w-10 text-right text-sm font-semibold text-gray-700 tabular-nums">+{data.stats[st.id]}</span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Привычки */}
              <Card title="Привычки">
                {data.habits.length === 0 ? (
                  <p className="text-sm text-gray-500">Привычек за период нет. Отметь у задачи «🔁 Привычка».</p>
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
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500">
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
                <p className="text-[11px] text-gray-500 mt-2">«—» — меньше двух таких дней за период.</p>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
