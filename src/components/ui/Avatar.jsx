import { useState } from 'react';
import { getInitials } from '../../utils/initials';
import { safeImageSrc } from '../../lib/safeImage';

// Одна и та же аватарка везде: фото или инициалы на фирменном градиенте.
// Раньше было три разных: серая в сайдбаре, бирюзовая в настройках, другая в шапке.
// Битая картинка (удалённый файл, блок CSP) — показываем инициалы, а не значок ошибки.
export default function Avatar({ src: rawSrc, name, className = '', textClassName = 'text-base' }) {
  const [brokenSrc, setBrokenSrc] = useState(null);
  // Ссылки на чужие серверы не грузим: они собирали бы IP тех, кто видит аватарку.
  const src = safeImageSrc(rawSrc);
  const showImage = src && brokenSrc !== src;
  return (
    <div className={`rounded-full overflow-hidden bg-gradient-to-br from-brand-400 to-brand-500 flex items-center justify-center ${className}`}>
      {showImage ? (
        <img src={src} alt={name || 'Аватар'} className="w-full h-full object-cover" onError={() => setBrokenSrc(src)} />
      ) : (
        <span className={`font-bold text-white select-none ${textClassName}`}>{getInitials(name)}</span>
      )}
    </div>
  );
}

// Тонкое кольцо прогресса до следующего уровня вокруг маленькой аватарки (шапка на телефоне).
export function MiniLevelRing({ progress = 0, size = 40, stroke = 2.5, children }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-gray-300/50" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="stroke-amber-400 transition-[stroke-dashoffset] duration-700"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.min(1, Math.max(0, progress)))}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}
