import { useEffect, useMemo, useRef } from 'react';
import { buildHeatmap } from '../../lib/heatmap';
import { parseDay } from '../../lib/gameRules';
import { plural } from '../../lib/plural';

const CELL = 12;
const GAP = 3;
const ROW_LABELS = ['Пн', '', 'Ср', '', 'Пт', '', ''];
const LEVEL_STYLE = [
  { background: 'rgb(var(--gray-400) / 0.18)' },
  { background: 'rgb(var(--brand-500) / 0.3)' },
  { background: 'rgb(var(--brand-500) / 0.55)' },
  { background: 'rgb(var(--brand-500) / 0.8)' },
  { background: 'rgb(var(--brand-600))' },
];

const dayTitle = (cell) => {
  const d = parseDay(cell.day);
  const what = cell.count === 0 ? 'ничего' : `${cell.count} ${plural(Math.round(cell.count), 'дело', 'дела', 'дел')}`;
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}: ${what}`;
};

// Год активности квадратиками: чем темнее, тем больше сделал в этот день.
export default function ActivityHeatmap({ completions, today }) {
  const map = useMemo(() => buildHeatmap(completions, today), [completions, today]);
  const scrollRef = useRef(null);
  // На узком экране показываем самое свежее — правый край.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const step = CELL + GAP;
  const months = map.months.filter((m, i, all) => !(i === 0 && all[1] && all[1].index - m.index < 3));

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
        <h3 className="text-sm font-semibold text-gray-700">🔥 Активность за год</h3>
        <p className="text-xs text-gray-500">
          {map.activeDays} {plural(map.activeDays, 'активный день', 'активных дня', 'активных дней')}
          {' · '}серия {map.currentStreak} {plural(map.currentStreak, 'день', 'дня', 'дней')}
          {' · '}рекорд {map.bestStreak}
        </p>
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col pt-4 flex-shrink-0" style={{ gap: GAP }} aria-hidden="true">
          {ROW_LABELS.map((l, i) => (
            <span key={i} className="text-[10px] leading-none text-gray-500 flex items-center" style={{ height: CELL }}>{l}</span>
          ))}
        </div>
        <div ref={scrollRef} className="overflow-x-auto no-scrollbar min-w-0">
          <div className="relative h-4" style={{ width: map.weeks.length * step }} aria-hidden="true">
            {months.map((m) => (
              <span key={m.index} className="absolute top-0 text-[10px] text-gray-500" style={{ left: m.index * step }}>{m.label}</span>
            ))}
          </div>
          <div className="flex" style={{ gap: GAP }} role="img" aria-label={`Активность за год: ${map.activeDays} активных дней`}>
            {map.weeks.map((week, w) => (
              <div key={w} className="flex flex-col" style={{ gap: GAP }}>
                {week.map((cell, d) => (
                  cell ? (
                    <span
                      key={d}
                      title={dayTitle(cell)}
                      className={`rounded-[3px] ${cell.day === today ? 'ring-1 ring-brand-500 ring-offset-1 ring-offset-transparent' : ''}`}
                      style={{ width: CELL, height: CELL, ...LEVEL_STYLE[cell.level] }}
                    />
                  ) : <span key={d} style={{ width: CELL, height: CELL }} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 mt-2 text-[10px] text-gray-500" aria-hidden="true">
        меньше
        {LEVEL_STYLE.map((st, i) => <span key={i} className="rounded-[3px]" style={{ width: 10, height: 10, ...st }} />)}
        больше
      </div>
    </div>
  );
}
