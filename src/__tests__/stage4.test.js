// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false }));
const { useAppStore } = await import('../store/useAppStore');
const { usePomodoroStore } = await import('../store/usePomodoroStore');
const { recordFocusSession } = await import('../hooks/usePomodoroTicker');
const { GUEST_KEYS } = await import('../lib/localStore');
const { completionForFocus, findMissedHabitPenalties, focusMinutesOn } = await import('../lib/completions');
const { calculateStreak, calculateStats } = await import('../utils/statsCalculator');
const { moodToRow, rowToMood, completionToRow, rowToCompletion } = await import('../lib/dbSync');
const { localDay, addDays, focusXP } = await import('../lib/gameRules');

const guest = { id: 'guest-1', email: 'guest@winfinity.app', isDemo: true };
const MIN = 60 * 1000;

describe('фокус-сессии в журнале', () => {
  it('1 XP за 5 минут, +1 к характеристике задачи или к Разуму', () => {
    expect(focusXP(25)).toBe(5);
    expect(focusXP(50)).toBe(10);
    const withTask = completionForFocus({ minutes: 25, item: { id: 'i1', title: 'Код', statType: 'success' } });
    expect(withTask).toMatchObject({ kind: 'focus', itemId: 'i1', xp: 5, statType: 'success', statBonus: 1, minutes: 25 });
    const noTask = completionForFocus({ minutes: 15 });
    expect(noTask).toMatchObject({ itemId: null, statType: 'mind', xp: 3 });
  });

  it('фокус над привычкой не отменяет штраф за её пропуск', () => {
    const today = '2026-10-09';
    const habit = { id: 'h1', title: 'Зарядка', xpReward: 20, repeatDays: [0, 1, 2, 3, 4, 5, 6], createdAt: '2026-10-07T08:00:00' };
    const focus = { ...completionForFocus({ minutes: 25, item: habit }), day: '2026-10-08' };
    const penalties = findMissedHabitPenalties([habit], [focus], today);
    expect(penalties.map((p) => p.day)).toContain('2026-10-08');
  });

  it('день с фокусом продлевает серию, штраф — нет', () => {
    const today = '2026-10-09';
    const focus = { kind: 'focus', day: addDays(today, -1) };
    const penalty = { kind: 'penalty', day: addDays(today, -2) };
    const done = { kind: 'done', day: addDays(today, -4) }; // два пропуска — заморозка не спасёт
    expect(calculateStreak([focus, done], today)).toBe(1);
    expect(calculateStreak([focus, penalty], today)).toBe(1);
    expect(calculateStreak([focus, { ...done, day: addDays(today, -2) }], today)).toBe(2);
  });

  it('бонус фокуса идёт в характеристику', () => {
    const c = completionForFocus({ minutes: 25, item: { id: 'x', statType: 'strength' } });
    expect(calculateStats([c]).strength.current).toBe(1);
  });

  it('минуты переживают запись в базу и обратно', () => {
    const c = completionForFocus({ minutes: 50 });
    expect(rowToCompletion(completionToRow(c, 'u1')).minutes).toBe(50);
  });
});

describe('таймер помодоро', () => {
  beforeEach(() => {
    usePomodoroStore.setState({ phase: 'work', status: 'idle', endsAt: null, remainingMs: null, workMinutes: 25, breakMinutes: 5, itemId: null });
  });

  it('считает остаток от момента окончания, а не тиками', () => {
    const t0 = 1_000_000;
    usePomodoroStore.getState().start(t0);
    expect(usePomodoroStore.getState().remaining(t0 + 10 * MIN)).toBe(15 * MIN);
  });

  it('пауза замораживает остаток, продолжение сдвигает окончание', () => {
    const t0 = 1_000_000;
    const s = usePomodoroStore.getState();
    s.start(t0);
    s.pause(t0 + 5 * MIN);
    expect(usePomodoroStore.getState().remaining(t0 + 60 * MIN)).toBe(20 * MIN);
    usePomodoroStore.getState().start(t0 + 60 * MIN);
    expect(usePomodoroStore.getState().endsAt).toBe(t0 + 80 * MIN);
    // Момент продолжения запоминается: экран не считает по часам старше него,
    // поэтому после «Дальше» сразу видно 20:00, а не больше.
    expect(usePomodoroStore.getState().startedAt).toBe(t0 + 60 * MIN);
    expect(usePomodoroStore.getState().remaining(t0 + 60 * MIN)).toBe(20 * MIN);
  });

  it('после фокуса сам стартует перерыв, после перерыва ждёт старта', () => {
    const t0 = 1_000_000;
    usePomodoroStore.getState().finishPhase(t0);
    expect(usePomodoroStore.getState()).toMatchObject({ phase: 'break', status: 'running', endsAt: t0 + 5 * MIN });
    usePomodoroStore.getState().finishPhase(t0 + 5 * MIN);
    expect(usePomodoroStore.getState()).toMatchObject({ phase: 'work', status: 'idle' });
  });

  it('длительность не меняется на ходу и ограничена 5..90', () => {
    const s = usePomodoroStore.getState();
    s.setWorkMinutes(500);
    expect(usePomodoroStore.getState().workMinutes).toBe(90);
    s.start(0);
    s.setWorkMinutes(15);
    expect(usePomodoroStore.getState().workMinutes).toBe(90);
  });
});

describe('запись фокуса и настроения (гость)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
  });

  it('засчитывает сессию один раз, даже если сработали две вкладки', () => {
    const endedAt = Date.now();
    expect(recordFocusSession({ minutes: 25, itemId: null, endedAt })).toBe(5);
    expect(recordFocusSession({ minutes: 25, itemId: null, endedAt })).toBe(0);
    expect(useAppStore.getState().totalXP).toBe(5);
    expect(JSON.parse(localStorage.getItem(GUEST_KEYS.completions))).toHaveLength(1);
  });

  it('старую забытую сессию не засчитывает', () => {
    expect(recordFocusSession({ minutes: 25, itemId: null, endedAt: Date.now() - 13 * 60 * MIN })).toBe(0);
  });

  it('дневной лимит 600 минут: остаток добирается частично', () => {
    const base = Date.now();
    for (let i = 0; i < 6; i++) recordFocusSession({ minutes: 90, itemId: null, endedAt: base - i });
    // 540 минут набрано, следующая сессия на 90 засчитается только на 60.
    expect(recordFocusSession({ minutes: 90, itemId: null, endedAt: base - 100 })).toBe(12);
    expect(focusMinutesOn(useAppStore.getState().completions, localDay())).toBe(600);
    expect(recordFocusSession({ minutes: 25, itemId: null, endedAt: base - 200 })).toBe(0);
  });

  it('настроение: одна запись на день, повтор перезаписывает', async () => {
    const today = localDay();
    useAppStore.getState().setMood({ day: today, mood: 4, energy: null, note: '' });
    useAppStore.getState().setMood({ day: today, mood: 2, energy: 3, note: 'устал' });
    expect(useAppStore.getState().moods).toHaveLength(1);
    expect(useAppStore.getState().moods[0]).toMatchObject({ mood: 2, energy: 3, note: 'устал' });

    await useAppStore.getState().load(null);
    await useAppStore.getState().load(guest);
    expect(useAppStore.getState().moods[0].mood).toBe(2);
  });

  it('маппинг настроения в базу обрезает заметку и пустую делает null', () => {
    const row = moodToRow({ day: '2026-10-09', mood: 5, energy: 4, note: '   ' }, 'u1');
    expect(row).toMatchObject({ user_id: 'u1', day: '2026-10-09', mood: 5, energy: 4, note: null });
    expect(moodToRow({ day: 'd', mood: 1, note: 'x'.repeat(900) }, 'u1').note).toHaveLength(500);
    expect(rowToMood({ day: 'd', mood: 3, energy: null, note: null, updated_at: 't' })).toEqual({ day: 'd', mood: 3, energy: null, note: '', updatedAt: 't' });
  });
});
