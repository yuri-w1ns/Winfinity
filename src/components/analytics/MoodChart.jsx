import { MOOD_LEVELS } from '../../data/moods';
import { parseDay } from '../../lib/gameRules';

const HEIGHT = 128;
// Настроение 1..5 → доля высоты сверху (5 — вверху, 1 — внизу), с отступами,
// чтобы точки не обрезались по краям.
const yOf = (mood) => 8 + ((5 - mood) / 4) * (HEIGHT - 16);

// График настроения по дням: сплошная линия по подряд отмеченным дням, пунктир через пропуски.
// Каждый день — широкая зона нажатия; выбранный день подсвечен столбиком.
export default function MoodChart({ days, moodsByDay, selected, onSelect, labelEvery = 1, formatLabel }) {
  const n = days.length;
  const x = (i) => ((i + 0.5) / n) * 100;

  // Отрезки линии из подряд отмеченных дней.
  const segments = [];
  let current = [];
  days.forEach((day, i) => {
    const m = moodsByDay.get(day);
    if (m) current.push(`${x(i)},${yOf(m.mood)}`);
    else if (current.length) { segments.push(current); current = []; }
  });
  if (current.length) segments.push(current);
  // Пропущенные дни соединяем пунктиром: динамика видна, но без вида, будто день отмечен.
  const bridges = segments.slice(1).map((seg, i) => [segments[i].at(-1), seg[0]]);

  const dot = n <= 14 ? 12 : n <= 31 ? 9 : 6;
  const marked = days.filter((d) => moodsByDay.has(d)).length;

  return (
    <div className="flex gap-2 select-none">
      {/* Шкала эмодзи слева */}
      <div className="relative w-5 flex-shrink-0" style={{ height: HEIGHT }} aria-hidden="true">
        {MOOD_LEVELS.filter((l) => l.value % 2 === 1).map((l) => (
          <span key={l.value} className="absolute left-0 text-sm leading-none -translate-y-1/2" style={{ top: yOf(l.value) }}>{l.emoji}</span>
        ))}
      </div>

      <div className="flex-1 min-w-0">
        <div className="relative" style={{ height: HEIGHT }}>
          {/* Пока отметок мало, пустая сетка выглядит сломанной — объясняем, что тут будет */}
          {marked < 2 && (
            <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
              <p className="px-4 py-2 rounded-xl text-xs text-gray-500 text-center" style={{ background: 'rgb(var(--white) / 0.75)' }}>
                {marked === 0 ? 'Отмечай настроение каждый день — тут появится график' : 'Ещё одна отметка, и появится линия'}
              </p>
            </div>
          )}
          {/* Сетка */}
          {[1, 3, 5].map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-dashed border-gray-200" style={{ top: yOf(v) }} aria-hidden="true" />
          ))}

          <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="mood-line" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'rgb(var(--brand-400))' }} />
                <stop offset="100%" style={{ stopColor: 'rgb(var(--brand-700))' }} />
              </linearGradient>
            </defs>
            {bridges.map(([a, b]) => (
              <polyline
                key={`gap-${a}`}
                points={`${a} ${b}`}
                fill="none"
                stroke="rgb(var(--brand-400))"
                strokeOpacity="0.55"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {segments.map((pts) => (
              <polyline
                key={pts[0]}
                points={pts.join(' ')}
                fill="none"
                stroke="url(#mood-line)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {days.map((day, i) => {
            const m = moodsByDay.get(day);
            const active = day === selected;
            const d = parseDay(day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelect(day)}
                aria-pressed={active}
                aria-label={`${d.getDate()}.${d.getMonth() + 1}: ${m ? MOOD_LEVELS[m.mood - 1].label : 'не отмечено'}`}
                className="absolute top-0 bottom-0 group"
                style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%` }}
              >
                <span className={`absolute inset-x-[15%] inset-y-0 rounded-lg transition-colors ${active ? 'bg-brand-500/10' : 'group-hover:bg-gray-500/5'}`} />
                {m && (
                  <span
                    className={`absolute left-1/2 rounded-full border-2 border-white shadow transition-transform ${active ? 'bg-brand-500' : 'bg-brand-500'}`}
                    style={{ top: yOf(m.mood), width: dot, height: dot, transform: `translate(-50%, -50%)${active ? ' scale(1.3)' : ''}` }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex mt-1.5">
          {days.map((day, i) => (
            <span
              key={day}
              className={`text-[10px] text-center whitespace-nowrap overflow-visible ${day === selected ? 'text-brand-700 font-semibold' : 'text-gray-400'}`}
              style={{ width: `${100 / n}%` }}
            >
              {i % labelEvery === 0 || day === selected ? formatLabel(day) : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
