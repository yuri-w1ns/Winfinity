import { describe, it, expect } from 'vitest';
import { evaluateAchievements, nearest, journal, plural, unlockId } from '../lib/achievements';
import { QUEST_ALL_BONUS_ID } from '../lib/gameRules';

let seq = 0;
const done = (day, hour = 12, extra = {}) => ({
  id: `c${seq++}`, kind: 'done', day, completedAt: new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).toISOString(),
  xp: 20, statType: 'mind', statBonus: 2, itemId: null, questId: null, ...extra,
});
const byId = (states, id) => states.find((s) => s.id === id);

describe('evaluateAchievements', () => {
  it('новичок: ничего не получено, следующая ступень — первая', () => {
    const s = evaluateAchievements({});
    expect(s.every((a) => a.reached === 0)).toBe(true);
    expect(byId(s, 'deeds').next).toBe(10);
    expect(journal(s)).toEqual([]);
  });

  it('дела: бонус за все квесты не считается, дата ступени — дата n-го дела', () => {
    const list = Array.from({ length: 10 }, (_, i) => done(`2026-10-${String(i + 1).padStart(2, '0')}`));
    list.push(done('2026-10-11', 12, { questId: QUEST_ALL_BONUS_ID, xp: 25 }));
    const deeds = byId(evaluateAchievements({ completions: list }), 'deeds');
    expect(deeds.value).toBe(10);
    expect(deeds.reached).toBe(1);
    expect(deeds.unlocks[0]).toMatchObject({ id: 'deeds.0', threshold: 10, at: list[9].completedAt });
    expect(byId(evaluateAchievements({ completions: list }), 'all_quests').value).toBe(1);
  });

  it('продуктивный день, ранняя пташка и ночное дело', () => {
    const list = [5, 6, 7, 8, 13].map((h) => done('2026-10-05', h)).concat(done('2026-10-06', 2));
    const s = evaluateAchievements({ completions: list });
    expect(byId(s, 'busy_day').value).toBe(5);
    expect(byId(s, 'busy_day').reached).toBe(1);
    expect(byId(s, 'early_bird').value).toBe(5);
    expect(byId(s, 'night_knight').reached).toBe(1);
  });

  it('серия привычки идёт по расписанию: пропуск «не своих» дней её не рвёт', () => {
    // Пн, Ср, Пт. 2026-10-05 — понедельник.
    const habit = { id: 'h', type: 'task', repeatDays: [1, 3, 5] };
    const days = ['2026-10-05', '2026-10-07', '2026-10-09', '2026-10-12', '2026-10-14', '2026-10-16', '2026-10-19'];
    const s = evaluateAchievements({ items: [habit], completions: days.map((d) => done(d, 12, { itemId: 'h' })) });
    expect(byId(s, 'habit_streak').value).toBe(7);
    // А пропуск среды обнуляет.
    const broken = days.filter((d) => d !== '2026-10-14');
    expect(byId(evaluateAchievements({ items: [habit], completions: broken.map((d) => done(d, 12, { itemId: 'h' })) }), 'habit_streak').value).toBe(4);
  });

  it('серия дней, возвращение после перерыва и штрафы не в счёт', () => {
    const list = ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-12'].map((d) => done(d));
    list.push({ ...done('2026-10-04'), kind: 'penalty', xp: -10 });
    const s = evaluateAchievements({ completions: list });
    expect(byId(s, 'day_streak').value).toBe(3);
    expect(byId(s, 'comeback').reached).toBe(1);
  });

  it('уровень по накопленному опыту и цели', () => {
    const list = Array.from({ length: 80 }, (_, i) => done('2026-10-01', 12, { xp: 20, id: `x${i}` }));
    list.push(done('2026-10-02', 12, { itemId: 'g' }));
    const s = evaluateAchievements({ completions: list, items: [{ id: 'g', type: 'goal' }] });
    // 1620 XP -> уровень 5.
    expect(byId(s, 'level').value).toBe(5);
    expect(byId(s, 'goals').reached).toBe(1);
  });

  it('фокус: сессии и часы', () => {
    const focus = Array.from({ length: 12 }, (_, i) => ({ ...done('2026-10-01', 10), id: `f${i}`, kind: 'focus', minutes: 25 }));
    const s = evaluateAchievements({ completions: focus });
    expect(byId(s, 'focus_sessions').reached).toBe(1);
    expect(byId(s, 'focus_hours').value).toBe(5);
  });

  it('настроение: по дням, повтор одного дня не считается', () => {
    const moods = ['2026-10-01', '2026-10-01', '2026-10-02'].map((day) => ({ day, mood: 3 }));
    expect(byId(evaluateAchievements({ moods }), 'mood_days').value).toBe(2);
  });
});

it('nearest: только начатые и не секретные, по близости к ступени', () => {
  const list = Array.from({ length: 9 }, (_, i) => done(`2026-10-${String(i + 1).padStart(2, '0')}`));
  const near = nearest(evaluateAchievements({ completions: list }));
  expect(near[0].id).toBe('deeds');
  expect(near.every((s) => !s.secret && s.value > 0)).toBe(true);
});

it('plural и unlockId', () => {
  expect([1, 2, 5, 11, 21, 22, 25].map((n) => plural(n, 'дело', 'дела', 'дел')))
    .toEqual(['дело', 'дела', 'дел', 'дел', 'дело', 'дела', 'дел']);
  expect(unlockId('deeds', 2)).toBe('deeds.2');
});
