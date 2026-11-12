const COLORS = ['#fbbf24', '#2dd4bf', '#a78bfa', '#f472b6', '#60a5fa'];
// Конфетти: раскладка фиксированная (не случайная), чтобы рендер был предсказуемым.
const PIECES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 6) * 0.07,
  color: COLORS[i % COLORS.length],
  drift: ((i % 5) - 2) * 18,
  rotate: (i * 47) % 360,
}));

export default function Confetti({ colors }) {
  return PIECES.map((p, i) => (
    <span
      key={i}
      className="absolute top-0 w-2 h-3 rounded-[2px] animate-confetti"
      style={{
        left: `${p.left}%`, background: colors ? colors[i % colors.length] : p.color, animationDelay: `${p.delay}s`,
        '--drift': `${p.drift}px`, '--rot': `${p.rotate}deg`,
      }}
      aria-hidden="true"
    />
  ));
}
