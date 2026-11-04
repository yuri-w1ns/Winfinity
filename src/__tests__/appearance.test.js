// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { resolveTheme, getTheme, setTheme, getAccent, setAccent } from '../lib/appearance';

describe('оформление', () => {
  beforeEach(() => localStorage.clear());

  it('«как в системе» берёт тему системы', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('по умолчанию светлая тема и бирюза, мусор в хранилище игнорируется', () => {
    expect(getTheme()).toBe('light');
    expect(getAccent()).toBe('teal');
    localStorage.setItem('winfinity_theme', 'neon');
    expect(getTheme()).toBe('light');
  });

  it('выбор сохраняется и ставится на <html>', () => {
    setTheme('dark');
    setAccent('violet');
    expect(getTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.accent).toBe('violet');
  });
});
