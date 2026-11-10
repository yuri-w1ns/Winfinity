import { useState } from 'react';

// Простой столбчатый график на SVG без библиотек.
// data: [{ key, label, value, tooltip }]. Отрицательные значения рисуются вниз от нуля.
// labelEvery: подписывать каждый N-й столбец (чтобы подписи не налезали).
export default function BarChart({ data, height = 140, color = 'rgb(var(--brand-500))', negativeColor = '#f43f5e', labelEvery = 1, ariaLabel }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  const width = 100; // в процентах через viewBox
  const slot = width / data.length;
  const gap = Math.min(slot * 0.25, 1.2);
  const zeroY = (max / span) * height;
  const y = (v) => (v >= 0 ? zeroY - (v / span) * height : zeroY);
  const h = (v) => Math.max(v === 0 ? 0 : 1.5, (Math.abs(v) / span) * height);

  return (
    <div className="relative select-none">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={ariaLabel}>
        <line x1="0" x2={width} y1={zeroY} y2={zeroY} stroke="rgba(0,0,0,0.12)" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => (
          <g key={d.key}>
            {/* Зона наведения шире самого столбца */}
            <rect
              x={i * slot} y="0" width={slot} height={height} fill="transparent"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              onTouchStart={() => setHover(i)}
            />
            <rect
              x={i * slot + gap / 2} y={y(d.value)} width={Math.max(slot - gap, 0.4)} height={h(d.value)}
              rx={Math.min(1, (slot - gap) / 3)}
              fill={d.value < 0 ? negativeColor : color}
              opacity={hover === null || hover === i ? 1 : 0.45}
              pointerEvents="none"
            >
              <title>{d.tooltip ?? `${d.label}: ${d.value}`}</title>
            </rect>
          </g>
        ))}
      </svg>
      <div className="flex mt-1">
        {data.map((d, i) => (
          <span key={d.key} className="text-[10px] text-gray-500 text-center overflow-visible whitespace-nowrap" style={{ width: `${100 / data.length}%` }}>
            {i % labelEvery === 0 ? d.label : ''}
          </span>
        ))}
      </div>
      {hover !== null && (
        <div
          className="absolute -top-2 px-2 py-1 rounded-lg bg-slate-800 text-white text-xs whitespace-nowrap pointer-events-none shadow-lg z-10"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%`, transform: 'translate(-50%, -100%)' }}
        >
          {data[hover].tooltip ?? `${data[hover].label}: ${data[hover].value}`}
        </div>
      )}
    </div>
  );
}
