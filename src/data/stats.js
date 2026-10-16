// Четыре характеристики персонажа — одно описание на всё приложение
// (раньше названия, иконки и цвета были скопированы в восемь файлов).
// Порядок совпадает с STAT_KEYS в lib/gameRules.js.
export const STATS = [
  { id: 'health', label: 'Здоровье', icon: '❤️', chip: 'bg-red-100 border-red-300 text-red-700', bar: 'from-red-400 to-red-600', hex: '#ef4444' },
  { id: 'strength', label: 'Сила', icon: '💪', chip: 'bg-orange-100 border-orange-300 text-orange-700', bar: 'from-orange-400 to-orange-600', hex: '#f97316' },
  { id: 'mind', label: 'Разум', icon: '🧠', chip: 'bg-purple-100 border-purple-300 text-purple-700', bar: 'from-purple-400 to-purple-600', hex: '#8b5cf6' },
  { id: 'success', label: 'Успех', icon: '🌟', chip: 'bg-yellow-100 border-yellow-300 text-yellow-700', bar: 'from-yellow-400 to-yellow-600', hex: '#eab308' },
];

// { health: 'Здоровье', ... }
export const STAT_NAMES = Object.fromEntries(STATS.map((s) => [s.id, s.label]));
// { health: '❤️ Здоровье', ... }
export const STAT_LABELS = Object.fromEntries(STATS.map((s) => [s.id, `${s.icon} ${s.label}`]));
