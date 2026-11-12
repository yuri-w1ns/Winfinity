// Фоны для фокуса. Синтезированные звуки — в lib/ambient.js.
// Свои треки: положи mp3 в public/audio и добавь строку в MY_TRACKS,
// например { id: 'beat-rain', name: 'Мой ambient', src: '/audio/beat-rain.mp3' }.
// Лучше брать луп без резкого начала и конца: он играет по кругу весь фокус.
export const MY_TRACKS = [];

export const AMBIENT_SOUNDS = [
  { id: 'off', name: 'Тишина', icon: '🔇' },
  { id: 'rain', name: 'Дождь', icon: '🌧️' },
  { id: 'brown', name: 'Глубокий шум', icon: '🌊' },
  { id: 'drone', name: 'Тёплый гул', icon: '🎛️' },
  ...MY_TRACKS.map((t) => ({ ...t, icon: '🎧' })),
];
