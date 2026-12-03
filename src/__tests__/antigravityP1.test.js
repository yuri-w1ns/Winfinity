// @vitest-environment jsdom
// Исправления P1 из аудита Antigravity.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

vi.mock('../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false }));
const { guessFromTitle } = await import('../lib/itemLogic');
const { guessDeed } = await import('../lib/deedGuess');
const { default: TaskList } = await import('../components/tasks/TaskList');
const { APP_PATHS } = await import('../lib/sections');

const sql = readFileSync(resolve(process.cwd(), 'supabase/schema.sql'), 'utf8');
const lastFn = (name) => {
  const start = sql.lastIndexOf(`create or replace function public.${name}`);
  return sql.slice(start, sql.indexOf('\n$$;', start));
};

describe('P1-2: проверки в базе', () => {
  it('в лигу можно войти только на текущую неделю', () => {
    const fn = lastFn('join_league');
    expect(fn).toContain("date_trunc('week', current_date - 1)");
    expect(fn).not.toContain('week < current_date - 7');
  });
  it('фокус нельзя записать быстрее реального времени', () => {
    const fn = lastFn('check_completion');
    expect(fn).toContain('focus sessions are too frequent');
    expect(fn).toContain('new.inserted_at := now()');
  });
  it('сброс данных удаляет и дуэли', () => {
    expect(lastFn('reset_my_data')).toContain('delete from public.duels');
  });
});

describe('P1-3: логика', () => {
  it('спорт качает Силу и в приложении, и на лендинге', () => {
    for (const title of ['Пробежка 5 км', 'Тренировка в зале', '50 отжиманий']) {
      expect(guessFromTitle(title)?.statType).toBe('strength');
      expect(guessDeed(title).stat).toBe('strength');
    }
    for (const title of ['Прогулка 30 минут', 'Выпить воды', 'Лечь спать до 23']) {
      expect(guessFromTitle(title)?.statType).toBe('health');
    }
  });

  it('пустой поиск: «Ничего не найдено», а не «Нет задач … начни с готового:»', () => {
    const html = renderToStaticMarkup(createElement(TaskList, { items: [], searching: true, onClearSearch: () => {} }));
    expect(html).toContain('Ничего не найдено');
    expect(html).toContain('Сбросить поиск');
    expect(html).not.toContain('готового:');
  });

  it('гостю известны все адреса приложения (остальное — 404)', () => {
    expect(APP_PATHS).toEqual(expect.arrayContaining(['/', '/focus', '/friends', '/settings']));
    expect(APP_PATHS).not.toContain('/nonsense');
  });
});
