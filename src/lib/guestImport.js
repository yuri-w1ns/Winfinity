import { readJSON, GUEST_KEYS } from './localStore';
import { localDay } from './gameRules';

// Перенос прогресса из демо-режима в настоящий аккаунт.
// Демо хранит всё в localStorage этого браузера; после входа в аккаунт
// предлагаем один раз перенести это в базу.

const list = (key) => {
  const v = readJSON(key, []);
  return Array.isArray(v) ? v : [];
};

export function readGuestData() {
  const items = list(GUEST_KEYS.items);
  return {
    tasks: items.filter((i) => i.type !== 'goal').map((i) => ({ ...i, type: 'task' })),
    goals: items.filter((i) => i.type === 'goal'),
    folders: list(GUEST_KEYS.folders),
    notes: list(GUEST_KEYS.notes),
    moods: list(GUEST_KEYS.moods),
    achievements: list(GUEST_KEYS.achievements),
    completions: list(GUEST_KEYS.completions),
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
  return completions.filter((c) => allowed.has(c.day) && (c.kind ?? 'done') !== 'penalty');
}

export function guestSummary(data = readGuestData()) {
  return {
    items: data.tasks.length + data.goals.length,
    notes: data.notes.length,
    folders: data.folders.length,
  };
}
