// Заголовок вкладки: «Раздел · Winfinity». Таймер фокуса дописывает спереди
// оставшееся время, поэтому базовую часть храним здесь, а не читаем из document.title.
const DEFAULT_TITLE = 'Winfinity — RPG-трекер продуктивности';
let base = DEFAULT_TITLE;

export const getBaseTitle = () => base;

export function setPageTitle(section) {
  base = section ? `${section} · Winfinity` : DEFAULT_TITLE;
  // Пока таймер идёт, заголовок обновит он сам (раз в секунду).
  if (!/^[🍅☕]/u.test(document.title)) document.title = base;
}
