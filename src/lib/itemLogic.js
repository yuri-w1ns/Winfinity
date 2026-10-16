// Чистые функции бизнес-логики задач: на вход объект, на выход новый объект.
// Ничего не сохраняют и не трогают React — поэтому их легко тестировать.

import { clampXP } from './gameRules';

// Сколько опыта даёт элемент (то же значение использует триггер в базе).
// Старые задачи могли иметь до 100 XP — режем до текущего потолка, как база.
export const xpOf = (item) => clampXP(item.xpReward || 10);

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
