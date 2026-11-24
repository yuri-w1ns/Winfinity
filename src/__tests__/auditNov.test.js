import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { isPushEndpoint } from '../lib/pushEndpoint';
import { secretMatches, fetchPaged } from '../../api/push-cron.js';
import { isBonus, isDeed } from '../lib/completions';
import { getTodayProgress } from '../utils/statsCalculator';
import { sanitizePomodoro } from '../store/usePomodoroStore';
import { useToastStore, showToast, MAX_TOASTS } from '../lib/toast';
import { useAmbientStore, isAmbientOn } from '../store/useAmbientStore';

const schema = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');

describe('аудит ноября: база', () => {
  it('цель в базе даёт ×2,5, как в клиенте', () => {
    const last = schema.slice(schema.lastIndexOf('create or replace function public.check_completion()'));
    expect(last).toMatch(/it\.type = 'goal' then round\(it\.xp_reward \* 2\.5\)/);
  });
  it('friends_overview удаляется перед первым созданием: повторный запуск схемы не падает', () => {
    const first = schema.indexOf('function public.friends_overview()');
    expect(schema.slice(first - 120, first)).toContain('drop function if exists public.friends_overview();');
  });
  it('тот же список сервисов пушей в базе и в коде', () => {
    expect(schema).toContain('fcm\\.googleapis\\.com|android\\.googleapis\\.com|updates\\.push\\.services\\.mozilla\\.com');
  });
});

describe('пуши: адрес подписки и секрет', () => {
  it('принимает только сервисы пушей браузеров', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isPushEndpoint('https://web.push.apple.com/QF')).toBe(true);
    expect(isPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=1')).toBe(true);
    expect(isPushEndpoint('https://evil.site/fcm.googleapis.com/')).toBe(false);
    expect(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isPushEndpoint('https://fcm.googleapis.com.evil.site/x')).toBe(false);
    expect(isPushEndpoint(null)).toBe(false);
  });
  it('секрет сравнивается целиком', () => {
    expect(secretMatches('Bearer s3cret', 's3cret')).toBe(true);
    expect(secretMatches('Bearer s3cre', 's3cret')).toBe(false);
    expect(secretMatches(undefined, 's3cret')).toBe(false);
  });
  it('читает все страницы, а не первые 1000 строк', async () => {
    const all = Array.from({ length: 2500 }, (_, i) => ({ i }));
    const rows = await fetchPaged(() => ({ range: async (a, b) => ({ data: all.slice(a, b + 1), error: null }) }));
    expect(rows).toHaveLength(2500);
  });
});

describe('счётчики дел без бонусов', () => {
  const today = '2026-11-24';
  const c = (questId, itemId = null) => ({ day: today, kind: 'done', questId, itemId });
  it('бонусы не дела', () => {
    expect(isBonus(c('daily_bonus'))).toBe(true);
    expect(isBonus(c('challenge:1'))).toBe(true);
    expect(isBonus(c('duo:2026-11-24'))).toBe(true);
    expect(isDeed(c('q-read'))).toBe(true);
    expect(isDeed(c(null, 't1'))).toBe(true);
  });
  it('прогресс дня не уходит за 100% от социальных бонусов', () => {
    const p = getTodayProgress({
      quests: [{}, {}, {}],
      completions: [c('q1'), c('q2'), c('q3'), c('daily_bonus'), c('challenge:1'), c('squad:2026-11-23'), c('invite:u')],
      today,
    });
    expect(p).toMatchObject({ completed: 3, total: 3 });
  });
});

describe('таймер: битое состояние из localStorage', () => {
  it('мусор превращается в начальное состояние, а не NaN', () => {
    const s = sanitizePomodoro({ status: 'paused', remainingMs: 'bad', workMinutes: -50, phase: 'x' });
    expect(s).toMatchObject({ status: 'idle', phase: 'work', remainingMs: null, workMinutes: 5 });
    expect(sanitizePomodoro(null)).toMatchObject({ status: 'idle', workMinutes: 25, breakMinutes: 5 });
  });
  it('нормальное состояние не трогает', () => {
    const s = sanitizePomodoro({ phase: 'work', status: 'running', endsAt: 123, workMinutes: 50, breakMinutes: 10 });
    expect(s).toMatchObject({ status: 'running', endsAt: 123, workMinutes: 50, breakMinutes: 10 });
  });
});

describe('тосты стопкой', () => {
  beforeEach(() => useToastStore.setState({ toasts: [] }));
  it('второй тост не стирает «Отменить» у первого', () => {
    showToast({ message: 'Задача удалена', actionText: 'Отменить' });
    showToast({ message: 'Задача удалена', actionText: 'Отменить' });
    expect(useToastStore.getState().toasts).toHaveLength(2);
  });
  it('не больше MAX_TOASTS', () => {
    for (let i = 0; i < 6; i++) showToast({ message: String(i) });
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(['3', '4', '5'].slice(-MAX_TOASTS));
  });
});

describe('плеер фона: пауза во время фокуса', () => {
  it('пауза глушит звук даже в фокусе, выбор трека снова включает', () => {
    useAmbientStore.setState({ sound: 'rain', preview: true, muted: false });
    expect(isAmbientOn(useAmbientStore.getState(), true)).toBe(true);
    useAmbientStore.getState().setPreview(false);
    expect(isAmbientOn(useAmbientStore.getState(), true)).toBe(false);
    useAmbientStore.getState().setSound('lofi');
    expect(isAmbientOn(useAmbientStore.getState(), true)).toBe(true);
  });
});
