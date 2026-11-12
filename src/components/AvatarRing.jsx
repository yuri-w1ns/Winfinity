import { calculateLevel } from '../utils/statsCalculator';
import Avatar from './ui/Avatar';
import { IconFlame } from './Icons';

// Аватар с кольцом опыта. Кольцо — прогресс до следующего уровня:
// начинается у левого края значка «УР.» внизу, идёт по часовой через верх
// и заканчивается у его правого края. Под значком кольца нет.
const SIZES = {
  lg: { box: 128, r: 59, stroke: 5, avatar: 104, badge: 44, flame: 30, text: 'text-4xl' },
  sm: { box: 56, r: 25.5, stroke: 3, avatar: 44, badge: 22, flame: 18, text: 'text-lg' },
};

const xpRange = (level) => [(level - 1) ** 2 * 100, level ** 2 * 100];

// streakTier — награда за серию (lib/streak.js): значок-пламя справа сверху.
export default function AvatarRing({ xp = 0, name, avatar, size = 'lg', streakTier = null }) {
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
  const flameAt = c + s.r * Math.SQRT1_2 - s.flame / 2; // точка кольца под 45° справа сверху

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
      <div className="absolute shadow-lg rounded-full" style={{ width: s.avatar, height: s.avatar, left: c - s.avatar / 2, top: c - s.avatar / 2 }}>
        <Avatar src={avatar} name={name} className="w-full h-full" textClassName={s.text} />
      </div>
      {streakTier && (
        <div
          className="absolute rounded-full flex items-center justify-center shadow-md ring-2 ring-white"
          style={{
            width: s.flame, height: s.flame, left: flameAt, top: c - s.r * Math.SQRT1_2 - s.flame / 2,
            background: `linear-gradient(135deg, ${streakTier.colors[0]}, ${streakTier.colors[1]})`,
          }}
          title={`${streakTier.name}: серия ${streakTier.days}+ дней`}
          aria-label={streakTier.name}
        >
          <IconFlame className={size === 'lg' ? 'w-4 h-4' : 'w-2.5 h-2.5'} style={{ color: '#fff', filter: 'drop-shadow(0 1px 1px rgb(0 0 0 / 0.35))' }} />
        </div>
      )}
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
