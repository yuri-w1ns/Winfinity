import { describe, it, expect } from 'vitest';
import { greeting, partOfDay } from '../lib/greeting';

const at = (h) => new Date(2026, 10, 4, h, 0);

describe('приветствие Гира', () => {
  it('время суток', () => {
    expect(partOfDay(7)).toBe('morning');
    expect(partOfDay(14)).toBe('day');
    expect(partOfDay(20)).toBe('evening');
    expect(partOfDay(2)).toBe('night');
  });
  it('первая фраза утра с именем', () => {
    expect(greeting(at(8), 'W1ns', 0)).toBe('Доброе утро, W1ns!');
  });
  it('вопрос получает знак вопроса, без имени нет запятой', () => {
    expect(greeting(at(14), '', 0.99)).toBe('Что будем побеждать сегодня?');
  });
});
