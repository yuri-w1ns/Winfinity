// Гир — помощник Winfinity: ведёт гид для новичка.
// Пока это готовая картинка из набора аватаров; когда появится свой арт
// с эмоциями, достаточно поменять этот компонент — настроения (mood) уже
// передаются: hi (машет), hint (подсказывает), happy (радуется).

export const MASCOT_NAME = 'Гир';
const MASCOT_IMAGE = '/icon/logo-zim.png';

const MOOD_ANIMATION = {
  hi: 'animate-mascot-wave',
  hint: '',
  happy: 'animate-mascot-hop',
};

export default function Mascot({ mood = 'hi', className = 'w-20 h-20' }) {
  return (
    <img
      src={MASCOT_IMAGE}
      alt={MASCOT_NAME}
      className={`rounded-full object-cover ring-2 ring-white shadow-md ${MOOD_ANIMATION[mood] ?? ''} ${className}`}
    />
  );
}
