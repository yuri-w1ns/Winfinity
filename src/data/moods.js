// Шкалы трекера настроения: 1 — плохо, 5 — отлично.
export const MOOD_LEVELS = [
  { value: 1, emoji: '😞', label: 'Плохо' },
  { value: 2, emoji: '😕', label: 'Так себе' },
  { value: 3, emoji: '😐', label: 'Нормально' },
  { value: 4, emoji: '🙂', label: 'Хорошо' },
  { value: 5, emoji: '😄', label: 'Отлично' },
];

export const ENERGY_LEVELS = [
  { value: 1, emoji: '🪫', label: 'Без сил' },
  { value: 2, emoji: '🥱', label: 'Вяло' },
  { value: 3, emoji: '🙂', label: 'Норм' },
  { value: 4, emoji: '💪', label: 'Бодро' },
  { value: 5, emoji: '⚡', label: 'На максимум' },
];

export const MOOD_NOTE_MAX_LENGTH = 500;

export const moodEmoji = (value) => MOOD_LEVELS.find((m) => m.value === value)?.emoji ?? '·';
