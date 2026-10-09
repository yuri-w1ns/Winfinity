// Правила игры в одном месте. Те же границы продублированы в базе
// (CHECK-ограничения в supabase/schema.sql), чтобы их нельзя было обойти
// запросом в обход интерфейса.
export const XP_MIN = 1;
export const XP_MAX = 100;
export const STAT_BONUS_MIN = 1;
export const STAT_BONUS_MAX = 10;
// Длина названий задач и папок (в базе для задач — items_title_length).
export const TITLE_MAX_LENGTH = 200;

// Зажимает число в диапазон [min, max]. Мусор (NaN, строки) -> fallback.
export function clamp(value, min, max, fallback = min) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const clampXP = (v) => clamp(v, XP_MIN, XP_MAX, 10);
export const clampStatBonus = (v) => clamp(v, STAT_BONUS_MIN, STAT_BONUS_MAX, 1);
