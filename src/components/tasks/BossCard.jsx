import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { currentBoss, bossHistory } from '../../lib/boss';
import { plural } from '../../lib/plural';
import { playSound } from '../../lib/sounds';

// Босс недели на главной: здоровье тает от каждого выполненного дела.
export default function BossCard() {
  const completions = useAppStore((s) => s.completions);
  const fight = useMemo(() => currentBoss(completions), [completions]);
  const trophies = useMemo(() => bossHistory(completions).filter((f) => f.defeated).length, [completions]);
  const { boss, hp, damage, left, defeated, daysLeft } = fight;

  // Удар во время работы: босс вздрагивает, над ним всплывает урон.
  // Сравниваем с прошлым значением прямо в рендере (без эффекта), как советует React.
  const [prev, setPrev] = useState({ damage, monday: fight.monday, hit: null, key: 0, justDefeated: false });
  if (prev.damage !== damage || prev.monday !== fight.monday) {
    const sameWeek = prev.monday === fight.monday;
    const hit = sameWeek && damage > prev.damage ? damage - prev.damage : null;
    setPrev({
      damage, monday: fight.monday, hit, key: prev.key + 1,
      justDefeated: sameWeek && defeated && prev.damage < hp,
    });
  }
  const { hit, key, justDefeated } = prev;

  useEffect(() => {
    if (justDefeated) playSound('levelup');
  }, [justDefeated]);

  // Босс повержен — карточка уходит с главной: трофей уже в коллекции, место нужнее задачам.
  // Только в момент победы показываем её, чтобы было видно, что босс пал.
  if (defeated && !justDefeated) return null;

  const share = Math.max(0, Math.min(1, left / hp));
  const days = `${daysLeft} ${plural(daysLeft, 'день', 'дня', 'дней')}`;

  return (
    <section
      aria-label="Босс недели"
      className={`mb-3 rounded-2xl border px-4 py-3 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors ${
        defeated ? 'bg-green-50/80 border-green-200/70' : 'border-white/80'
      }`}
      style={defeated ? undefined : { background: 'rgb(var(--white) / 0.7)' }}
    >
      <div className="flex items-center gap-3">
        <div className="relative flex-shrink-0">
          <span
            key={hit ? `hit-${key}` : 'idle'}
            className={`w-11 h-11 rounded-xl flex items-center justify-center text-2xl ${
              defeated ? 'bg-green-100 grayscale-[60%] opacity-70' : 'bg-red-50'
            } ${hit ? 'animate-boss-hit' : ''} ${justDefeated ? 'animate-levelup-pop' : ''}`}
            aria-hidden="true"
          >
            {boss.icon}
          </span>
          {hit && (
            <span key={`dmg-${key}`} className="absolute left-1/2 top-0 text-xs font-extrabold text-red-500 pointer-events-none animate-boss-dmg tabular-nums">
              −{hit}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <p className={`text-sm font-semibold truncate ${defeated ? 'text-green-800' : 'text-gray-800'}`}>
              {defeated ? `${boss.name} повержен!` : boss.name}
            </p>
            <span className="ml-auto text-[11px] font-medium text-gray-500 flex-shrink-0">
              {defeated ? `трофеев: ${trophies}` : `ещё ${days}`}
            </span>
          </div>

          {defeated ? (
            <p className="mt-0.5 text-xs text-green-700">Трофей твой. Новый босс придёт в понедельник.</p>
          ) : (
            <>
              <div
                className="mt-1.5 h-2 rounded-full bg-gray-200/60 overflow-hidden"
                role="progressbar" aria-valuemin={0} aria-valuemax={hp} aria-valuenow={left}
                aria-label="Здоровье босса"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-500 to-rose-400 transition-[width] duration-700 ease-out"
                  style={{ width: `${share * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-gray-500 truncate">
                <span className="font-semibold text-gray-600 tabular-nums">{left} / {hp} HP</span>
                {' · '}
                {damage > 0 ? 'каждый XP за дело бьёт по нему' : `«${boss.taunt}»`}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
