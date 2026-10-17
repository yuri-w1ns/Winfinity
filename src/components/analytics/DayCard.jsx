import { MOOD_LEVELS, ENERGY_LEVELS } from '../../data/moods';
import { STATS } from '../../data/stats';
import { parseDay } from '../../lib/gameRules';
import { WEEKDAY_LONG } from '../../lib/analytics';

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const longDate = (day) => {
  const d = parseDay(day);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${WEEKDAY_LONG[d.getDay()]}`;
};

const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

function Mini({ label, value, tone }) {
  return (
    <div className={`flex-1 rounded-2xl px-3 py-2 ${tone}`}>
      <div className="text-lg font-bold tabular-nums leading-tight">{value}</div>
      <div className="text-[11px] opacity-75">{label}</div>
    </div>
  );
}

// Карточка выбранного дня: настроение, опыт, что сделано, что выросло, что пропущено.
export default function DayCard({ details, isToday, onEditMood }) {
  const { mood, xp, done, focusMinutes, stats, missed } = details;
  const grown = STATS.filter((s) => stats[s.id] > 0);
  const moodLevel = mood && MOOD_LEVELS[mood.mood - 1];
  const energyLevel = mood?.energy && ENERGY_LEVELS[mood.energy - 1];

  return (
    <div key={details.day} className="animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center text-2xl flex-shrink-0">
          {moodLevel ? moodLevel.emoji : '💭'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-gray-400">{isToday ? 'Сегодня' : longDate(details.day)}</div>
          <div className="font-semibold text-gray-800">
            {moodLevel ? moodLevel.label : 'Настроение не отмечено'}
            {energyLevel && <span className="font-normal text-gray-500"> · {energyLevel.emoji} {energyLevel.label.toLowerCase()}</span>}
          </div>
          {mood?.note && <p className="text-sm text-gray-500 mt-0.5 break-words">«{mood.note}»</p>}
        </div>
        <button
          type="button"
          onClick={onEditMood}
          className="flex-shrink-0 px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold hover:bg-purple-100 transition-colors"
        >
          {mood ? 'Изменить' : 'Отметить'}
        </button>
      </div>

      <div className="flex gap-2 mt-4">
        <Mini label="опыта" value={`${signed(xp)} XP`} tone={xp < 0 ? 'bg-rose-50 text-rose-700' : 'bg-purple-50 text-purple-800'} />
        <Mini label="сделано" value={done.length} tone="bg-emerald-50 text-emerald-800" />
        <Mini label="фокуса" value={`${focusMinutes} мин`} tone="bg-sky-50 text-sky-800" />
      </div>

      {grown.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {grown.map((s) => (
            <span key={s.id} className={`px-2.5 py-1 rounded-full border text-xs font-medium ${s.chip}`}>
              {s.icon} {s.label} +{stats[s.id]}
            </span>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {done.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[11px] flex items-center justify-center flex-shrink-0">✓</span>
              <span className="flex-1 min-w-0 truncate text-gray-700">{c.icon ? `${c.icon} ` : ''}{c.title}{c.quest && <span className="text-gray-400"> · квест</span>}</span>
              <span className="text-xs font-semibold text-purple-600 tabular-nums">{signed(c.xp)}</span>
            </li>
          ))}
        </ul>
      )}

      {missed.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {missed.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <span className={`w-5 h-5 rounded-full border-2 flex-shrink-0 ${c.pending ? 'border-gray-300' : 'border-rose-300 bg-rose-50'}`} />
              <span className={`flex-1 min-w-0 truncate ${c.pending ? 'text-gray-500' : 'text-rose-700'}`}>{c.icon ? `${c.icon} ` : ''}{c.title}</span>
              <span className={`text-xs tabular-nums ${c.pending ? 'text-gray-400' : 'text-rose-500 font-semibold'}`}>
                {c.pending ? 'ещё не сделано' : c.xp ? signed(c.xp) : 'пропущено'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {done.length === 0 && missed.length === 0 && focusMinutes === 0 && (
        <p className="text-sm text-gray-400 mt-4">В этот день ничего не отмечено.</p>
      )}
    </div>
  );
}
