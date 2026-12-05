import { readJSON, GUEST_KEYS } from './localStore';
import { localDay } from './gameRules';
import { normalizeItem } from './itemLogic';

// Перенос прогресса из демо-режима в настоящий аккаунт.
// Демо хранит всё в localStorage этого браузера; после входа в аккаунт
// предлагаем один раз перенести это в базу.

const list = (key) => {
  const v = readJSON(key, []);
  return Array.isArray(v) ? v : [];
};
// Только объекты: мусор в localStorage (ручная правка, старая версия) ронял
// перенос целиком — одна битая задача, и база отклоняла всю пачку.
const objects = (key) => list(key).filter((x) => x && typeof x === 'object' && !Array.isArray(x));

export function readGuestData() {
  const items = objects(GUEST_KEYS.items).map(normalizeItem);
  return {
    tasks: items.filter((i) => i.type !== 'goal').map((i) => ({ ...i, type: 'task' })),
    goals: items.filter((i) => i.type === 'goal'),
    folders: objects(GUEST_KEYS.folders),
    notes: objects(GUEST_KEYS.notes),
    moods: objects(GUEST_KEYS.moods),
    achievements: list(GUEST_KEYS.achievements),
    completions: objects(GUEST_KEYS.completions),
  };
}

// Есть ли что переносить (пустые подсказки гида не считаем).
export function hasGuestData(data = readGuestData()) {
  return data.tasks.length + data.goals.length + data.notes.length + data.folders.length > 0;
}

// База принимает отметки «выполнено» только за вчера/сегодня/завтра (защита от накрутки),
// поэтому из истории переносим только свежие, и только обычные и фокус (не штрафы).
export function importableCompletions(completions, now = new Date()) {
  const day = (offset) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return localDay(d);
  };
  const allowed = new Set([day(-1), day(0)]);
  // База пускает не больше 150 минут фокуса за час: всё, что сверх, она бы отклонила.
  // Берём сессии по порядку, пока влезают, — остальные не отправляем вовсе.
  let focusLeft = 150;
  return completions.filter((c) => {
    if (!allowed.has(c.day) || (c.kind ?? 'done') === 'penalty') return false;
    if (c.kind !== 'focus') return true;
    const minutes = Number(c.minutes) || 0;
    if (minutes > focusLeft) return false;
    focusLeft -= minutes;
    return true;
  });
}

export function guestSummary(data = readGuestData()) {
  return {
    items: data.tasks.length + data.goals.length,
    notes: data.notes.length,
    folders: data.folders.length,
  };
}
