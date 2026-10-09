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
  createdAt: r.created_at,
  completedAt: r.completed_at,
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
    const { error } = await supabase.from(table).upsert(toUpsert);
    if (error) throw new Error(`[${table}] сохранение: ${error.message}`);
  }
  if (toDelete.length) {
    const { error } = await supabase.from(table).delete().in('id', toDelete);
    if (error) throw new Error(`[${table}] удаление: ${error.message}`);
  }
}
