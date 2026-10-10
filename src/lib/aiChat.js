import { calculateStats, calculateLevel, calculateStreak } from '../utils/statsCalculator';
import { summarize, periodDays } from './analytics';
import { isHabit, STAT_KEYS } from './gameRules';
import { CHAT_CONTEXT_MAX_LENGTH } from './aiShared';

// Сводку о пользователе собирает клиент: все данные уже загружены в хранилище,
// серверу не нужно делать лишние запросы к базе.

const STAT_NAMES = { health: 'Здоровье', strength: 'Сила', mind: 'Разум', success: 'Успех' };

// Короткая сводка о пользователе для модели: без лишних данных, только то,
// что нужно, чтобы советовать по делу.
export function buildUserContext({ name, totalXP, items, completions, moods, now = new Date() }) {
  const stats = calculateStats(completions, now);
  const days = periodDays(14);
  const s = summarize(completions, moods, days);
  const open = items.filter((i) => !i.completed && !isHabit(i));
  const habits = items.filter(isHabit);
  const lastMoods = moods.slice(-7).map((m) => `${m.day}: настроение ${m.mood}/5${m.energy ? `, энергия ${m.energy}/5` : ''}${m.note ? ` («${m.note.slice(0, 80)}»)` : ''}`);

  return [
    `Имя: ${name || 'Герой'}. Уровень ${calculateLevel(totalXP)}, опыт ${totalXP} XP, серия ${calculateStreak(completions)} дн.`,
    `Характеристики (0–100, тают без дела): ${STAT_KEYS.map((k) => `${STAT_NAMES[k]} ${stats[k].current}${stats[k].fading ? ' (падает)' : ''}`).join(', ')}.`,
    `За 14 дней: сделано дел ${s.done}, фокус ${s.focusMinutes} мин, активных дней ${s.activeDays}, штрафы ${s.penaltyXP} XP.`,
    `Цели: ${listTitles(open.filter((i) => i.type === 'goal'))}.`,
    `Открытые задачи: ${listTitles(open.filter((i) => i.type === 'task'))}.`,
    `Планы: ${listTitles(open.filter((i) => i.type === 'plan'))}.`,
    `Привычки: ${listTitles(habits)}.`,
    `Настроение за неделю: ${lastMoods.length ? lastMoods.join('; ') : 'не отмечалось'}.`,
    `Сегодня: ${now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}.`,
  ].join('\n').slice(0, CHAT_CONTEXT_MAX_LENGTH);
}

const listTitles = (items) => (items.length ? items.slice(0, 15).map((i) => `«${i.title}»`).join(', ') : 'нет');

