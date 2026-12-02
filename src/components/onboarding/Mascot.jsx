// Гир — проводник Winfinity. Пока это простая векторная заготовка:
// когда появится нарисованный персонаж, достаточно заменить этот компонент,
// настроения (mood) останутся теми же: hi, hint, happy.

import { useId } from 'react';

export const MASCOT_NAME = 'Гир';

// Лёгкое движение по настроению: машет при встрече, подпрыгивает в конце.
const MOOD_ANIMATION = { hi: 'animate-mascot-wave', hint: '', happy: 'animate-mascot-hop' };

export default function Mascot({ mood = 'hi', className = 'w-20 h-20' }) {
  const happy = mood === 'happy';
  const lookX = mood === 'hint' ? 2 : 0;
  const lookY = mood === 'hint' ? -2 : 0;
  // Свой id градиента у каждого Гира: два на странице с одним id="gir-body"
  // ссылались на один градиент, и при скрытии первого второй терял заливку.
  const gradientId = `gir-body-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 120 120" className={`${MOOD_ANIMATION[mood] ?? ''} ${className}`} role="img" aria-label={MASCOT_NAME}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5EEAD4" />
          <stop offset="1" stopColor="#0ABAB5" />
        </linearGradient>
      </defs>

      {/* Тень */}
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#000" opacity="0.08" />

      {/* Антенна со звездой */}
      <path d="M60 26 Q58 16 64 10" stroke="#0A8F8B" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path
        d="M65 3 l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"
        fill="#FBBF24"
      />

      {/* Руки: в «привет» правая машет */}
      <path d="M26 72 Q16 78 18 88" stroke="#0A9E9A" strokeWidth="7" fill="none" strokeLinecap="round" />
      {mood === 'hi' ? (
        <path d="M94 66 Q106 56 104 44" stroke="#0A9E9A" strokeWidth="7" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M94 72 Q104 78 102 88" stroke="#0A9E9A" strokeWidth="7" fill="none" strokeLinecap="round" />
      )}

      {/* Тело */}
      <path d="M60 24 C86 24 98 44 98 68 C98 92 82 108 60 108 C38 108 22 92 22 68 C22 44 34 24 60 24 Z" fill={`url(#${gradientId})`} />
      <ellipse cx="60" cy="82" rx="22" ry="18" fill="#fff" opacity="0.28" />
      <ellipse cx="44" cy="40" rx="9" ry="5" fill="#fff" opacity="0.35" transform="rotate(-25 44 40)" />

      {/* Глаза */}
      {happy ? (
        <>
          <path d="M40 60 Q46 52 52 60" stroke="#134E4A" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M68 60 Q74 52 80 60" stroke="#134E4A" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="46" cy="58" rx="8" ry="9.5" fill="#fff" />
          <ellipse cx="74" cy="58" rx="8" ry="9.5" fill="#fff" />
          <circle cx={47 + lookX} cy={59 + lookY} r="4.5" fill="#134E4A" />
          <circle cx={75 + lookX} cy={59 + lookY} r="4.5" fill="#134E4A" />
          <circle cx={48.5 + lookX} cy={57 + lookY} r="1.5" fill="#fff" />
          <circle cx={76.5 + lookX} cy={57 + lookY} r="1.5" fill="#fff" />
        </>
      )}

      {/* Щёки и рот */}
      <ellipse cx="36" cy="72" rx="5" ry="3" fill="#F472B6" opacity="0.45" />
      <ellipse cx="84" cy="72" rx="5" ry="3" fill="#F472B6" opacity="0.45" />
      {happy ? (
        <path d="M50 72 Q60 84 70 72 Z" fill="#134E4A" />
      ) : (
        <path d="M52 74 Q60 80 68 74" stroke="#134E4A" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}

      {/* Подсказка: искорка у головы */}
      {mood === 'hint' && (
        <g fill="#FBBF24">
          <path d="M104 22 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <circle cx="96" cy="36" r="2" />
        </g>
      )}
    </svg>
  );
}
