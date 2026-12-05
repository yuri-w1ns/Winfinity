import { localDay, addDays, parseDay } from './gameRules.js';

// Быстрый ввод: «завтра бег», «отчёт в пт», «зал через 3 дня», «зарядка каждый день».
// Находим в названии дату или повтор, возвращаем их и название без этих слов.
// Время («в 7») не трогаем: оно остаётся в названии как подсказка себе.

const L = '\\p{L}'; // буква (кириллица тоже), для границ слов: \b с кириллицей не работает
const word = (body) => new RegExp(`(?<![${L}\\d])(?:${body})(?![${L}])`, 'iu');

const WEEKDAYS = [
  // [номер как в Date.getDay(), формы]
  [1, 'пн|понедельник'],
  [2, 'вт|вторник'],
  [3, 'ср|среду|среда'],
  [4, 'чт|четверг'],
  [5, 'пт|пятницу|пятница'],
  [6, 'сб|субботу|суббота'],
  [0, 'вс|воскресенье'],
];
const WEEKDAY_PLURAL = [
  [1, 'понедельникам'], [2, 'вторникам'], [3, 'средам'], [4, 'четвергам'],
  [5, 'пятницам'], [6, 'субботам'], [0, 'воскресеньям'],
];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// Формы месяцев явно: раньше хватало трёх первых букв, и «10 марафон» или
// «3 мармеладки» становились датой, а «5 май» — наоборот, не понимался.
const MONTH_FORMS = [
  'январ[ьяюе]|янв', 'феврал[ьяюе]|фев', 'март[аеу]?|мар', 'апрел[ьяюе]|апр', 'ма[йяею]',
  'июн[ьяюе]|июн', 'июл[ьяюе]|июл', 'август[аеу]?|авг', 'сентябр[ьяюе]|сент|сен',
  'октябр[ьяюе]|окт', 'ноябр[ьяюе]|ноя', 'декабр[ьяюе]|дек',
];
const MONTH_RE = MONTH_FORMS.map((f) => `(?:${f})`).join('|');
const monthIndex = (text) => MONTH_FORMS.findIndex((f) => new RegExp(`^(?:${f})$`, 'iu').test(text));

const ALL = [0, 1, 2, 3, 4, 5, 6];
const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Ближайший такой день недели, сегодня тоже подходит.
function nextWeekday(today, dow) {
  const diff = (dow - parseDay(today).getDay() + 7) % 7;
  return addDays(today, diff);
}

// День и месяц: в этом году, а если уже прошёл — в следующем.
function dayMonth(today, d, m) {
  const year = Number(today.slice(0, 4));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  let day = ymd(year, m, d);
  if (parseDay(day).getDate() !== d) return null; // 31 февраля и т. п.
  if (day >= today) return day;
  // Уже прошёл — в следующем году. 29 февраля бывает не каждый год: ищем
  // ближайший високосный (иначе выходило несуществующее «2029-02-29»).
  for (let y = year + 1; y <= year + 8; y += 1) {
    day = ymd(y, m, d);
    if (parseDay(day).getDate() === d) return day;
  }
  return null;
}

const RULES = [
  // Повторы — превращают задачу в привычку.
  { re: word('каждый\\s+день|ежедневно'), repeat: () => ALL },
  { re: word('по\\s+будням|в\\s+будни'), repeat: () => [1, 2, 3, 4, 5] },
  { re: word('по\\s+выходным'), repeat: () => [0, 6] },
  ...WEEKDAY_PLURAL.map(([dow, form]) => ({ re: word(`по\\s+(?:${form})`), repeat: () => [dow] })),
  ...WEEKDAYS.map(([dow, forms]) => ({ re: word(`кажд(?:ый|ую|ое)\\s+(?:${forms})`), repeat: () => [dow] })),

  // Даты.
  { re: word('послезавтра'), date: (t) => addDays(t, 2) },
  { re: word('завтра'), date: (t) => addDays(t, 1) },
  { re: word('сегодня'), date: (t) => t },
  { re: word('через\\s+неделю'), date: (t) => addDays(t, 7) },
  { re: word('через\\s+(\\d{1,2})\\s+(?:день|дня|дней)'), date: (t, m) => addDays(t, Number(m[1])) },
  { re: word('на\\s+выходных'), date: (t) => nextWeekday(t, 6) },
  ...WEEKDAYS.map(([dow, forms]) => ({ re: word(`(?:во?\\s+)?(?:${forms})`), date: (t) => nextWeekday(t, dow) })),
  { re: word(`(\\d{1,2})\\s+(${MONTH_RE})`), date: (t, m) => {
    const idx = monthIndex(m[2]);
    return idx < 0 ? null : dayMonth(t, Number(m[1]), idx + 1);
  } },
  // Дата числом «20.12». Без предлога — только в конце фразы: иначе «выпить 1.5 литра»
  // становилось 1 мая. Соседние цифры и точки («1.2.3», «2/3») датой не считаем.
  { re: new RegExp(`(?<![${L}\\d.,/])(?:к|до|на)\\s+(\\d{1,2})\\.(\\d{1,2})(?![\\d.,/])`, 'iu'), date: (t, m) => dayMonth(t, Number(m[1]), Number(m[2])) },
  { re: new RegExp(`(?<![${L}\\d.,/])(\\d{1,2})\\.(\\d{1,2})(?=\\s*[!?;)]?\\s*$)`, 'u'), date: (t, m) => dayMonth(t, Number(m[1]), Number(m[2])) },
];

// → { dueDate, repeatDays, title, phrase } или null, если ничего не нашли.
export function parseQuickDate(text, today = localDay()) {
  if (!text) return null;
  for (const rule of RULES) {
    const m = text.match(rule.re);
    if (!m) continue;
    const dueDate = rule.date ? rule.date(today, m) : null;
    const repeatDays = rule.repeat ? rule.repeat() : null;
    if (!dueDate && !repeatDays) continue;
    const title = (text.slice(0, m.index) + text.slice(m.index + m[0].length))
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.!?])/g, '$1')
      .trim();
    // Одно слово «завтра» без дела — пока не трогаем, человек ещё печатает.
    if (!title) return null;
    return { dueDate, repeatDays, title, phrase: m[0].trim() };
  }
  return null;
}

const DOW_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
// «каждый понедельник», но «каждую среду» и «каждое воскресенье».
const EVERY_DOW = [
  'каждое воскресенье', 'каждый понедельник', 'каждый вторник', 'каждую среду',
  'каждый четверг', 'каждую пятницу', 'каждую субботу',
];

// Подпись для подсказки: «завтра, пт 13 ноября» или «по будням».
export function quickDateLabel(parsed, today = localDay()) {
  if (!parsed) return '';
  if (parsed.repeatDays) {
    const days = [...parsed.repeatDays].sort();
    if (days.length === 7) return 'каждый день';
    if (days.join() === '1,2,3,4,5') return 'по будням';
    if (days.join() === '0,6') return 'по выходным';
    return EVERY_DOW[days[0]];
  }
  const d = parseDay(parsed.dueDate);
  const human = `${DOW_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (parsed.dueDate === today) return `сегодня, ${human}`;
  if (parsed.dueDate === addDays(today, 1)) return `завтра, ${human}`;
  return human;
}
