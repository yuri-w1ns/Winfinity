import { createId } from '../utils/id';

// ============================================================
//  Перенос старых данных из localStorage.
//  До этапа 7 календарь, идеи и достижения жили только в браузере.
//  Эти функции превращают старый формат в новый, чтобы при первом входе
//  всё уехало в базу и ничего не потерялось.
// ============================================================

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// В базе id — uuid. Очень старые записи могли получить id из Date.now() — даём новый.
const safeId = (id) => (typeof id === 'string' && UUID_RE.test(id) ? id : createId());

// Старые ключи: у вошедшего пользователя — с его id, без входа — общий.
export const legacyKeys = (userId) => ({
  events: [`winfinity_calendar_events_${userId}`, 'winfinity_calendar_events'],
  notes: [`winfinity_notes_${userId}`, 'winfinity_notes'],
  achievements: [`winfinity_achievements_${userId}`, 'unlockedAchievements'],
});

// Старый календарь: { 'ГГГГ-М-Д': [{ id, text, completed }] }, месяц с нуля (январь = 0).
// Новый: плоский список { id, day: 'ГГГГ-ММ-ДД', text, completed, createdAt }.
export function legacyEventsToList(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return [];
  const list = [];
  for (const [key, events] of Object.entries(map)) {
    const [y, m, d] = key.split('-').map(Number);
    if (!y || !Number.isInteger(m) || !d || !Array.isArray(events)) continue;
    const day = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    for (const e of events) {
      const text = typeof e?.text === 'string' ? e.text.trim().slice(0, 500) : '';
      if (!text) continue;
      list.push({ id: safeId(e.id), day, text, completed: !!e.completed, createdAt: new Date().toISOString() });
    }
  }
  return list;
}

// Старые заметки: [{ id, title, content, createdAt }]. Пустые выкидываем — база их не примет.
export function legacyNotesToList(notes) {
  if (!Array.isArray(notes)) return [];
  return notes
    .filter((n) => n && String(n.title ?? '').trim() && String(n.content ?? '').trim())
    .map((n) => {
      const created = new Date(n.createdAt);
      return {
        id: safeId(n.id),
        title: String(n.title).trim().slice(0, 200),
        content: String(n.content).slice(0, 20000),
        createdAt: Number.isNaN(created.getTime()) ? new Date().toISOString() : created.toISOString(),
      };
    });
}

export const legacyAchievementsToList = (ids) =>
  (Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && id.length <= 64))] : []);

// Склеить то, что уже есть, с перенесённым: без дублей по id.
export const mergeById = (current, extra) => {
  const ids = new Set(current.map((x) => x.id));
  return [...current, ...extra.filter((x) => !ids.has(x.id))];
};
