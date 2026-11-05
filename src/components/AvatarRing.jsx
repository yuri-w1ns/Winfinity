import { calculateLevel } from '../utils/statsCalculator';
import { getInitials } from '../utils/initials';

// Аватар с кольцом опыта. Кольцо — прогресс до следующего уровня:
// начинается у левого края значка «УР.» внизу, идёт по часовой через верх
// и заканчивается у его правого края. Под значком кольца нет.
const SIZES = {
  lg: { box: 128, r: 59, stroke: 5, avatar: 104, badge: 44, text: 'text-4xl' },
  sm: { box: 56, r: 25.5, stroke: 3, avatar: 44, badge: 22, text: 'text-lg' },
};

const xpRange = (level) => [(level - 1) ** 2 * 100, level ** 2 * 100];

export default function AvatarRing({ xp = 0, name, avatar, size = 'lg' }) {
  const s = SIZES[size];
  const level = calculateLevel(xp);
  const [from, to] = xpRange(level);
  const progress = Math.min(1, Math.max(0, (xp - from) / (to - from)));

  const c = s.box / 2;
  const circ = 2 * Math.PI * s.r;
  // Половина угла, который закрывает значок (плюс зазор в толщину кольца).
  const half = Math.asin(Math.min(0.95, (s.badge / 2 + s.stroke) / s.r));
  const arc = circ * (1 - half / Math.PI);           // длина кольца без участка под значком
  const startDeg = 90 + (half * 180) / Math.PI;      // 90° — низ круга, сдвигаемся к левому краю значка
  const badgeTop = c + s.r - s.badge / 2;

  return (
    <div
      className="relative flex-shrink-0"
      style={{ width: s.box, height: badgeTop + s.badge }}
      title={`${xp - from} / ${to - from} XP до уровня ${level + 1}`}
    >
      <svg width={s.box} height={s.box} className="absolute inset-x-0 top-0" aria-hidden="true">
        <g transform={`rotate(${startDeg} ${c} ${c})`} fill="none" strokeLinecap="round" strokeWidth={s.stroke}>
          <circle cx={c} cy={c} r={s.r} className="stroke-gray-300/50" strokeDasharray={`${arc} ${circ}`} />
          <circle
            cx={c}
            cy={c}
            r={s.r}
            className="stroke-amber-400 transition-[stroke-dasharray] duration-700 ease-out"
            strokeDasharray={`${Math.max(progress * arc, 0.01)} ${circ}`}
          />
        </g>
      </svg>
      <div
        className="absolute rounded-full overflow-hidden bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center shadow-lg"
        style={{ width: s.avatar, height: s.avatar, left: c - s.avatar / 2, top: c - s.avatar / 2 }}
      >
        {avatar ? (
          <img src={avatar} alt={name} className="w-full h-full object-cover" />
        ) : (
          <span className={`${s.text} font-bold text-white`}>{getInitials(name)}</span>
        )}
      </div>
      <div
        className="absolute rounded-full bg-gradient-to-b from-amber-400 to-amber-500 text-white font-bold shadow-md flex flex-col items-center justify-center"
        style={{ width: s.badge, height: s.badge, left: c - s.badge / 2, top: badgeTop }}
        aria-label={`Уровень ${level}`}
      >
        {size === 'lg' ? (
          <>
            <span className="leading-none text-[9px]">УР.</span>
            <span className="leading-none text-sm font-extrabold">{level}</span>
          </>
        ) : (
          <span className="leading-none text-[10px] font-extrabold">{level}</span>
        )}
      </div>
    </div>
  );
}
