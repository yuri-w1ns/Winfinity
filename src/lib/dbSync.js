import { supabase } from './supabaseClient';
import { clampXP, clampStatBonus } from './gameRules';

// ============================================================
//  Переводчики между формой данных в коде (camelCase) и в базе
//  (snake_case). База — источник истины, поэтому маппинг в обе стороны.
// ============================================================

// Элемент (задача/цель/план): код -> строка базы.
// type передаётся снаружи, чтобы он всегда совпадал с массивом (tasks -> 'task').
export const itemToRow = (item, userId, type) => ({
  id: item.id,
  user_id: userId,
  type: type || item.type || 'task',
  title: item.title,
  icon: item.icon ?? null,
  completed: !!item.completed,
  folder_id: item.folder ?? null,
  sort_order: item.order ?? 0,
  stat_type: item.statType ?? null,
  stat_bonus: item.statBonus == null ? null : clampStatBonus(item.statBonus),
  xp_reward: clampXP(item.xpReward ?? 10),
  subtasks: item.subtasks ?? [],
  repeat_days: item.repeatDays?.length ? item.repeatDays : null,
  due_date: item.dueDate || null,
  created_at: item.createdAt ?? new Date().toISOString(),
  completed_at: item.completedAt ?? null,
});

// Элемент: строка базы -> код.
export const rowToItem = (r) => ({
  id: r.id,
  type: r.type,
  title: r.title,
  icon: r.icon,
  completed: r.completed,
  folder: r.folder_id,
  order: r.sort_order,
  statType: r.stat_type,
  statBonus: r.stat_bonus,
  xpReward: r.xp_reward,
  subtasks: r.subtasks ?? [],
  repeatDays: r.repeat_days ?? null,
  dueDate: r.due_date ?? null,
  createdAt: r.created_at,
  completedAt: r.completed_at,
});

// Запись журнала выполнений: код <-> база.
export const completionToRow = (c, userId) => ({
  id: c.id,
  user_id: userId,
  item_id: c.itemId ?? null,
  quest_id: c.questId ?? null,
  kind: c.kind ?? 'done',
  day: c.day,
  completed_at: c.completedAt,
  xp: c.xp,
  stat_type: c.statType ?? null,
  stat_bonus: c.statBonus ?? null,
  title: c.title ?? null,
  minutes: c.minutes ?? null,
});
export const rowToCompletion = (r) => ({
  id: r.id,
  itemId: r.item_id,
  questId: r.quest_id,
  kind: r.kind ?? 'done',
  day: r.day,
  completedAt: r.completed_at,
  xp: r.xp,
  statType: r.stat_type,
  statBonus: r.stat_bonus,
  title: r.title,
  minutes: r.minutes ?? null,
});

// Настроение за день: код <-> база.
export const moodToRow = (m, userId) => ({
  user_id: userId,
  day: m.day,
  mood: m.mood,
  energy: m.energy ?? null,
  note: m.note?.trim() ? m.note.trim().slice(0, 500) : null,
  updated_at: m.updatedAt ?? new Date().toISOString(),
});
export const rowToMood = (r) => ({
  day: r.day,
  mood: r.mood,
  energy: r.energy,
  note: r.note ?? '',
  updatedAt: r.updated_at,
});

// Папка: код <-> база.
export const folderToRow = (f, userId) => ({
  id: f.id,
  user_id: userId,
  name: f.name,
  icon: f.icon ?? null,
});
export const rowToFolder = (r) => ({ id: r.id, name: r.name, icon: r.icon });

// ============================================================
//  Универсальная синхронизация массива с таблицей.
//  Сравниваем прошлое и новое состояние по id и отправляем в базу
//  только разницу: добавленные/изменённые -> upsert, удалённые -> delete.
//  Работает оптимистично: UI уже обновлён, база догоняет в фоне.
//  Ошибку бросает наружу — вызывающий код решает, как показать её пользователю.
// ============================================================
export async function syncCollection(table, prev, next, toRow) {
  if (!supabase) return;
  const prevById = new Map(prev.map((i) => [i.id, i]));

  const nextIds = new Set(next.map((i) => i.id));

  // Добавленные или изменённые строки.
  const toUpsert = [];
  for (const item of next) {
    const before = prevById.get(item.id);
    if (!before || JSON.stringify(before) !== JSON.stringify(item)) {
      toUpsert.push(toRow(item));
    }
  }

  // Удалённые (были в prev, нет в next).
  const toDelete = prev.filter((i) => !nextIds.has(i.id)).map((i) => i.id);

  if (toUpsert.length) {
    const { error, status } = await supabase.from(table).upsert(toUpsert);
    if (error) throw Object.assign(new Error(`[${table}] сохранение: ${error.message}`), { status, code: error.code });
  }
  if (toDelete.length) {
    const { error, status } = await supabase.from(table).delete().in('id', toDelete);
    if (error) throw Object.assign(new Error(`[${table}] удаление: ${error.message}`), { status, code: error.code });
  }
}

// Событие календаря: код <-> база. day — 'YYYY-MM-DD'.
export const rowToEvent = (r) => ({
  id: r.id, day: r.day, text: r.text, completed: r.completed, createdAt: r.created_at,
});

// Заметка-идея: код <-> база.
// Колонка position (порядок заметок) появилась миграцией «Этап 14». Пока база
// не обновлена, её нельзя отправлять: Supabase отклонит всю запись. Флаг
// выставляет загрузка данных, проверив колонку отдельным запросом.
export const dbFeatures = { notePosition: false };

export const noteToRow = (n, userId) => ({
  id: n.id,
  user_id: userId,
  title: n.title,
  content: n.content ?? '',
  created_at: n.createdAt ?? new Date().toISOString(),
  ...(dbFeatures.notePosition ? { position: n.position ?? null } : {}),
});
export const rowToNote = (r) => ({
  id: r.id, title: r.title, content: r.content, createdAt: r.created_at, position: r.position ?? null,
});

// Порядок заметок из базы: по position, а заметки без места (новые с устройства
// со старой версией) — наверх, свежие первыми.
export function sortNotesByPosition(notes) {
  return [...notes].sort((a, b) => {
    const pa = a.position ?? -1;
    const pb = b.position ?? -1;
    if (pa !== pb) return pa - pb;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}
