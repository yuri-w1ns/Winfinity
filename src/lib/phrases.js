// Быстрые фразы другу вместо чата: один огонёк-фраза в день каждому другу.
// Ключ — эмодзи, он же хранится в cheers.emoji. Список совпадает с проверкой в базе (phrases.sql).
export const PHRASES = [
  { emoji: '🔥', text: 'Красава!' },
  { emoji: '💪', text: 'Погнали вместе!' },
  { emoji: '👏', text: 'Горжусь тобой' },
  { emoji: '⚡', text: 'Давай, ещё одно дело' },
  { emoji: '👀', text: 'Ты где? Серия ждёт' },
  { emoji: '🤝', text: 'Я тоже сегодня в деле' },
];

export const phraseText = (emoji) => (PHRASES.find((p) => p.emoji === emoji) || PHRASES[0]).text;
