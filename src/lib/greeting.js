// Приветствие Гира на пустом чате: по времени суток + общие фразы, через запятую имя.
// q: true — фраза-вопрос, в конце ставим «?», иначе «!».

const BY_TIME = {
  morning: [{ t: 'Доброе утро' }, { t: 'Утро доброе' }, { t: 'Подъём, герой' }],
  day: [{ t: 'Добрый день' }, { t: 'Как проходит день', q: true }],
  evening: [{ t: 'Добрый вечер' }, { t: 'Как прошёл день', q: true }],
  night: [{ t: 'Не спится', q: true }, { t: 'Ночная смена' }],
};

const ANY = [
  { t: 'С чего начнём', q: true },
  { t: 'Готов развиваться', q: true },
  { t: 'Какой план на сегодня', q: true },
  { t: 'Погнали прокачиваться' },
  { t: 'Что будем побеждать сегодня', q: true },
];

export function partOfDay(hour) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'day';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}

// rnd — число от 0 до 1 (в тестах передаём своё, в приложении Math.random()).
export function greeting(date = new Date(), name = '', rnd = Math.random()) {
  const pool = [...BY_TIME[partOfDay(date.getHours())], ...ANY];
  const { t, q } = pool[Math.min(pool.length - 1, Math.floor(rnd * pool.length))];
  const who = name.trim();
  return `${t}${who ? `, ${who}` : ''}${q ? '?' : '!'}`;
}
