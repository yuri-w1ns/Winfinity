// Фоны для фокуса. Синтезированные звуки — в lib/ambient.js.
// Свои треки: положи mp3 в public/audio и добавь строку в MY_TRACKS,
// например { id: 'beat-rain', name: 'Rain Walk', src: '/audio/beat-rain.mp3', artist: 'W1ns' }.
// Лучше брать луп без резкого начала и конца: он играет по кругу весь фокус.
export const MY_TRACKS = [];

export const AMBIENT_SOUNDS = [
  { id: 'off', name: 'Тишина', icon: '🔇' },
  { id: 'rain', name: 'Дождь', icon: '🌧️', artist: 'Winfinity', art: ['#93c5fd', '#3b82f6', '#1e3a8a'] },
  { id: 'brown', name: 'Глубокий шум', icon: '🌊', artist: 'Winfinity', art: ['#fcd34d', '#d97706', '#78350f'] },
  { id: 'drone', name: 'Тёплый гул', icon: '🎛️', artist: 'Winfinity', art: ['#5eead4', '#0d9488', '#134e4a'] },
  ...MY_TRACKS.map((t) => ({ artist: 'W1ns', art: ['#f9a8d4', '#c084fc', '#4c1d95'], ...t, icon: '🎧' })),
];

// Треки плеера — всё, кроме «Тишины».
export const PLAYER_TRACKS = AMBIENT_SOUNDS.filter((s) => s.id !== 'off');

// Соседний трек по кругу: dir = 1 вперёд, −1 назад. С «Тишины» вперёд — первый трек.
export function stepTrack(tracks, id, dir) {
  if (!tracks.length) return 'off';
  const i = tracks.findIndex((t) => t.id === id);
  if (i < 0) return dir > 0 ? tracks[0].id : tracks[tracks.length - 1].id;
  return tracks[(i + dir + tracks.length) % tracks.length].id;
}
