import { PhoneScreen, LevelCard, XpToast, StatBars, StreakRow } from './AppBits';

// Рука держит телефон, а интерфейс вылезает из экрана за рамки квадрата.
// --p (0→1) ставит motion.js, пока блок проходит экран: карточки разъезжаются из телефона наружу.
// Рука нарисована плоско в два слоя: ладонь за телефоном, большой палец и кончики пальцев перед ним.
// Координаты рук в единицах телефона: телефон занимает x 0..280, y 0..580.

const SKIN = '#e9a98b';
const SKIN_DARK = '#d08a6c';
const NAIL = '#f7d6c6';
const SLEEVE = '#ffb21e';

const HandBack = () => (
  <svg className="lp-hand-svg" viewBox="-140 0 560 928" aria-hidden="true">
    <path fill={SLEEVE} d="M250 800 L420 700 L560 860 L560 928 L320 928 Z" />
    <path fill={SKIN} d="M14 420 C-34 470 -44 600 -6 676 C34 752 132 800 236 826 C300 842 360 820 404 772 C440 732 430 680 400 640 C372 600 330 560 300 520 L300 380 Z" />
    <path fill={SKIN_DARK} d="M300 520 C330 560 372 600 400 640 C420 668 428 700 420 726 C396 690 350 650 300 610 Z" />
  </svg>
);

const HandFront = () => (
  <svg className="lp-hand-svg" viewBox="-140 0 560 928" aria-hidden="true">
    {[300, 356, 412, 468].map((y, i) => (
      <g key={y}>
        <path fill={i % 2 ? SKIN : SKIN_DARK} d={`M352 ${y} C312 ${y - 2} 270 ${y + 2} 266 ${y + 22} C262 ${y + 42} 304 ${y + 48} 352 ${y + 46} Z`} />
        <path fill={NAIL} d={`M276 ${y + 12} C268 ${y + 16} 268 ${y + 30} 278 ${y + 34} C286 ${y + 30} 286 ${y + 16} 276 ${y + 12} Z`} opacity="0.9" />
      </g>
    ))}
    <path fill={SKIN} d="M-46 640 C-40 560 -6 486 40 430 C60 406 96 414 90 446 C80 500 56 556 46 640 Z" />
    <path fill={NAIL} d="M58 424 C72 414 88 422 84 440 C80 456 62 458 54 446 C50 438 52 430 58 424 Z" />
  </svg>
);

export default function HandPhone() {
  return (
    <div className="lp-stage" data-progress>
      <div className="lp-square" aria-hidden="true" />
      <div className="lp-device">
        <HandBack />
        <div className="lp-phone" data-ui aria-label="Экран приложения Winfinity">
          <span className="lp-island" aria-hidden="true" />
          <PhoneScreen />
        </div>
        <HandFront />
      </div>

      <div className="lp-out" style={{ left: '22%', top: '6%', width: '40%', '--x': -62, '--y': -38, '--r': '-4deg' }}>
        <LevelCard level={8} xp={12} label="Новый уровень!" />
      </div>
      <div className="lp-out" style={{ left: '30%', top: '30%', '--x': 150, '--y': -110, '--r': '6deg' }}>
        <XpToast xp={40} stat="strength" />
      </div>
      <div className="lp-out" style={{ left: '22%', top: '44%', width: '40%', '--x': 78, '--y': 22, '--r': '3deg' }}>
        <StatBars />
      </div>
      <div className="lp-out lp-out--streak" style={{ left: '20%', top: '70%', '--x': -55, '--y': 40, '--r': '-5deg' }}>
        <div data-ui className="ui-card ui-pad"><StreakRow size={26} /></div>
      </div>
    </div>
  );
}
