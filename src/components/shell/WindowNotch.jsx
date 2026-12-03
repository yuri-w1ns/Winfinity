import FocusPill from './FocusPill';
import { useFocusPillVisible } from '../../hooks/useFocusPillVisible';

// Шапка окна в виде «чёлки» iPhone X: тонкая полоса по всей ширине,
// которая посередине плавно опускается вниз вокруг надписи WINFINITY.
//
// Как нарисовано: один полупрозрачный div, у которого видимая часть задана
// маской из двух слоёв. Первый слой — полоса на всю ширину (BAND px высотой),
// второй — SVG-форма «чёлки» по центру с вогнутыми скруглениями по бокам.
// Цвет один на всю фигуру, поэтому стыков между полосой и чёлкой не видно.

const BAND = 28; // высота полосы, px
const HEIGHT = 80; // высота чёлки вместе с полосой
const BODY = 212; // ширина нижней части чёлки
const SHOULDER = 16; // радиус вогнутого «плеча», где полоса переходит в чёлку
const CORNER = 22; // радиус нижних углов
const WIDTH = BODY + SHOULDER * 2;

const R = WIDTH - SHOULDER; // правый край тела чёлки
const NOTCH_PATH = [
  `M0 0 H${WIDTH} V${BAND}`,
  `Q${R} ${BAND} ${R} ${BAND + SHOULDER}`,
  `V${HEIGHT - CORNER} Q${R} ${HEIGHT} ${R - CORNER} ${HEIGHT}`,
  `H${SHOULDER + CORNER} Q${SHOULDER} ${HEIGHT} ${SHOULDER} ${HEIGHT - CORNER}`,
  `V${BAND + SHOULDER} Q${SHOULDER} ${BAND} 0 ${BAND} Z`,
].join(' ');

const notchSvg = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${WIDTH}' height='${HEIGHT}'><path d='${NOTCH_PATH}'/></svg>`,
)}")`;

const maskStyle = {
  maskImage: `linear-gradient(#000, #000), ${notchSvg}`,
  maskSize: `100% ${BAND}px, ${WIDTH}px ${HEIGHT}px`,
  maskPosition: 'top left, top center',
  maskRepeat: 'no-repeat',
  WebkitMaskImage: `linear-gradient(#000, #000), ${notchSvg}`,
  WebkitMaskSize: `100% ${BAND}px, ${WIDTH}px ${HEIGHT}px`,
  WebkitMaskPosition: 'top left, top center',
  WebkitMaskRepeat: 'no-repeat',
};

export const NOTCH_BAND_HEIGHT = BAND;

export default function WindowNotch({ onSignOut, title }) {
  const showTimer = useFocusPillVisible();
  return (
    <div className="hidden md:block absolute inset-x-0 top-0 z-30 pointer-events-none">
      {/* Мягкая тень вокруг фигуры. filter висит на обёртке: на самом
          div с маской тень обрезалась бы маской. */}
      <div style={{ filter: 'drop-shadow(0 4px 10px rgba(15, 23, 42, 0.06))' }}>
        <div className="bg-white/45" style={{ height: HEIGHT, ...maskStyle }} />
      </div>

      {/* Кнопки-«светофор»: красная — выйти из аккаунта */}
      <div className="absolute left-5 flex items-center gap-2 pointer-events-auto" style={{ top: BAND / 2 - 6 }}>
        <button
          type="button"
          onClick={onSignOut}
          title="Выйти из аккаунта"
          aria-label="Выйти из аккаунта"
          className="group w-3 h-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors shadow-sm flex items-center justify-center"
        >
          <svg className="w-2 h-2 text-red-950/70 opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
            <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" />
          </svg>
        </button>
        <div className="w-3 h-3 rounded-full bg-yellow-500 shadow-sm" />
        <div className="w-3 h-3 rounded-full bg-green-500 shadow-sm" />
      </div>

      {/* Надпись в чёлке и под ней — где мы сейчас */}
      <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center" style={{ top: BAND - 18 }}>
        <div className="flex items-center gap-2.5 h-6">
          <img src="/icon/logo-mark.png" alt="" className="h-5 w-auto" draggable="false" />
          <span className="text-[15px] font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
        </div>
        {/* Идёт фокус, а мы в другом разделе — вместо названия раздела тикает таймер */}
        {showTimer ? (
          <span className="mt-0.5"><FocusPill /></span>
        ) : title && (
          <span key={title} className="mt-1 text-xs font-semibold text-brand-700 animate-fade-in whitespace-nowrap">{title}</span>
        )}
      </div>
    </div>
  );
}
