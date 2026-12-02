// Чистые функции бизнес-логики задач: на вход объект, на выход новый объект.
// Ничего не сохраняют и не трогают React — поэтому их легко тестировать.

import { clampXP, clampStatBonus, DEFAULT_TASK_SIZE, localDay, addDays, parseDay, rewardXP } from './gameRules';
import { createId } from '../utils/id';

// Сколько опыта даёт элемент. Базовую награду режем до потолка, как база
// (старые задачи могли иметь до 100 XP), а цели получают свой множитель.
export const xpOf = (item) => rewardXP(item.type, clampXP(item.xpReward || 10));

// Переключить «выполнено». Вместе с задачей отмечаются/снимаются все подзадачи.
// Возвращает новый элемент и изменение опыта (+xp или -xp).
export function toggleCompletion(item, now = new Date()) {
  const completed = !item.completed;
  return {
    item: {
      ...item,
      completed,
      completedAt: completed ? now.toISOString() : null,
      subtasks: (item.subtasks || []).map((s) => ({ ...s, completed })),
    },
    xpDelta: completed ? xpOf(item) : -xpOf(item),
  };
}

// Изменить подзадачи. Задача с подзадачами считается выполненной,
// когда отмечены ВСЕ подзадачи; без подзадач завершённость не трогаем.
export function updateSubtasks(item, updateSubs, now = new Date()) {
  const subtasks = updateSubs(item.subtasks || []);
  const wasCompleted = Boolean(item.completed);
  const completed = subtasks.length > 0 ? subtasks.every((s) => s.completed) : wasCompleted;

  let xpDelta = 0;
  if (completed !== wasCompleted) xpDelta = completed ? xpOf(item) : -xpOf(item);

  return {
    item: {
      ...item,
      subtasks,
      completed,
      completedAt: completed ? (wasCompleted ? item.completedAt : now.toISOString()) : null,
    },
    xpDelta,
  };
}

// Элемент, прочитанный из localStorage (гость) или пришедший из старой версии,
// мог испортиться: ручная правка, обрыв записи. Чиним поля, на которых падает
// интерфейс (subtasks.filter, new Date(dueDate), title.trim), вместо экрана ошибки.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export function normalizeItem(raw) {
  const item = { ...raw };
  item.title = typeof raw.title === 'string' ? raw.title : String(raw.title ?? '');
  item.subtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks
      .filter((sub) => sub && typeof sub === 'object')
      .map((sub) => ({ ...sub, title: typeof sub.title === 'string' ? sub.title : String(sub.title ?? '') }))
    : [];
  item.repeatDays = Array.isArray(raw.repeatDays)
    ? raw.repeatDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : null;
  if (item.repeatDays && !item.repeatDays.length) item.repeatDays = null;
  item.dueDate = typeof raw.dueDate === 'string' && DAY_RE.test(raw.dueDate) && !Number.isNaN(parseDay(raw.dueDate).getTime())
    ? raw.dueDate
    : null;
  item.completed = Boolean(raw.completed);
  return item;
}

// Новый элемент списка. Один шаблон для окна создания и для заданий ИИ,
// чтобы у всех задач были одинаковые поля. Встаёт наверх: order меньше всех в списке.
export function createItem(data, { type, items = [], now = new Date() }) {
  return {
    id: createId(),
    title: data.title,
    completed: false,
    icon: data.icon || '📝',
    folder: data.folder ?? null,
    order: Math.min(0, ...items.map((i) => i.order || 0)) - 1,
    type,
    createdAt: now.toISOString(),
    completedAt: null,
    statType: data.statType || 'strength',
    statBonus: clampStatBonus(data.statBonus ?? DEFAULT_TASK_SIZE.statBonus),
    xpReward: clampXP(data.xpReward ?? DEFAULT_TASK_SIZE.xp),
    repeatDays: data.repeatDays ?? null,
    // День, на который задача запланирована ('YYYY-MM-DD'), — по нему её показывает календарь.
    dueDate: data.dueDate || null,
    subtasks: [],
  };
}

// Применить правку из окна редактирования. У выполненной задачи награду не меняем:
// иначе можно «выполнить» за 1 XP, поднять награду до максимума, снять отметку
// (или наоборот) и нафармить опыт.
export function applyItemEdit(item, changes) {
  const merged = { ...item, ...changes, id: item.id };
  return item.completed
    ? { ...merged, xpReward: item.xpReward, statBonus: item.statBonus, statType: item.statType }
    : merged;
}

// Старое событие календаря { id, day, text, completed } -> задача на этот день.
// Календарь теперь показывает задачи с датой, а отдельных событий больше нет.
// Маленький размер: событие обычно короткое дело («позвонить», «зал»).
export function eventToTask(event) {
  return {
    id: event.id,
    title: String(event.text ?? '').trim().slice(0, 500),
    completed: Boolean(event.completed),
    icon: '📅',
    folder: null,
    order: 0,
    type: 'task',
    createdAt: event.createdAt ?? new Date().toISOString(),
    completedAt: event.completed ? (event.createdAt ?? null) : null,
    statType: 'success',
    statBonus: 1,
    xpReward: 10,
    repeatDays: null,
    dueDate: event.day,
    subtasks: [],
  };
}

// Подпись даты задачи для списка: «сегодня», «завтра», «вчера» или «17 окт».
// overdue — дата прошла, а задача не сделана (бейдж красный).
export function dueDateLabel(item, today = localDay()) {
  if (!item.dueDate) return null;
  const overdue = !item.completed && item.dueDate < today;
  let text;
  if (item.dueDate === today) text = 'сегодня';
  else if (item.dueDate === addDays(today, 1)) text = 'завтра';
  else if (item.dueDate === addDays(today, -1)) text = 'вчера';
  else text = parseDay(item.dueDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
  return { text, overdue };
}

// Угадываем характеристику и иконку по названию, чтобы новичку не выбирать
// их вручную. Ищем по началу слова: «бег» найдёт «бегать», «пробежка» — нет.
// Деление то же, что на лендинге (Scenes.jsx) и в его примере (deedGuess.js):
// Сила — спорт и нагрузка, Здоровье — сон, вода, прогулки, зарядка, врач.
// Раньше бег и зал здесь качали Здоровье, а лендинг обещал Силу.
const GUESS_RULES = [
  { stat: 'strength', icon: '🏋️', words: ['бег', 'пробеж', 'спорт', 'трениров', 'зал', 'отжим', 'присед', 'подтяг', 'турник', 'плава', 'бассейн', 'жим', 'штанг', 'гантел', 'кардио', 'велосипед', 'бокс', 'футбол'] },
  { stat: 'health', icon: '🥗', words: ['зарядк', 'йог', 'растяж', 'шаг', 'прогулк', 'гулят', 'вод', 'сон', 'спать', 'поспа', 'выспат', 'еда', 'завтрак', 'обед', 'ужин', 'врач', 'зуб', 'витамин', 'медитац', 'душ'] },
  { stat: 'mind', icon: '📚', words: ['читат', 'прочит', 'книг', 'глав', 'учит', 'выучи', 'урок', 'курс', 'англ', 'язык', 'слов', 'изучи', 'лекци', 'react', 'код', 'программ'] },
  { stat: 'success', icon: '💼', words: ['работ', 'проект', 'отчёт', 'отчет', 'созвон', 'встреч', 'клиент', 'резюме', 'собес', 'деньг', 'оплат', 'бит', 'трек', 'релиз', 'запуст'] },
  { stat: 'strength', icon: '💪', words: ['убрат', 'уборк', 'помыт', 'постира', 'починит', 'ремонт', 'перенест', 'дров', 'холодн'] },
];

export function guessFromTitle(title) {
  const words = String(title).toLowerCase().split(/[^a-zа-яё0-9]+/i).filter(Boolean);
  for (const rule of GUESS_RULES) {
    if (words.some((w) => rule.words.some((start) => w.startsWith(start)))) {
      return { statType: rule.stat, icon: rule.icon };
    }
  }
  return null;
}
