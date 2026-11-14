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

  it('по умолчанию тема как в системе и бирюза, мусор в хранилище игнорируется', () => {
    expect(getTheme()).toBe('system');
    expect(getAccent()).toBe('teal');
    localStorage.setItem('winfinity_theme', 'neon');
    expect(getTheme()).toBe('system');
  });

  it('выбор сохраняется и ставится на <html>', () => {
    setTheme('dark');
    setAccent('violet');
    expect(getTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.accent).toBe('violet');
  });
});

describe('фон по умолчанию', () => {
  it('следует за темой, пока фон не выбран сам', async () => {
    const { effectiveBackground, DEFAULT_BACKGROUND, DEFAULT_DARK_BACKGROUND } = await import('../store/useAppStore');
    expect(effectiveBackground(null, 'dark')).toBeNull(); // профиль ещё грузится
    expect(effectiveBackground('', 'light')).toBe(DEFAULT_BACKGROUND);
    expect(effectiveBackground('', 'dark')).toBe(DEFAULT_DARK_BACKGROUND);
    expect(effectiveBackground('/bg/bg_1.jpg', 'dark')).toBe('/bg/bg_1.jpg');
  });
});

describe('стиль приложения', async () => {
  const { getStyle, setStyle, applyStyle } = await import('../lib/appearance');
  it('по умолчанию стекло, выбор запоминается и ставится на <html>', () => {
    localStorage.removeItem('winfinity_style');
    expect(getStyle()).toBe('glass');
    setStyle('neu');
    expect(getStyle()).toBe('neu');
    expect(document.documentElement.dataset.style).toBe('neu');
    localStorage.setItem('winfinity_style', 'мусор');
    applyStyle();
    expect(document.documentElement.dataset.style).toBe('glass');
  });
});

describe('плеер фона', async () => {
  const { stepTrack } = await import('../data/ambient');
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('листает по кругу, с тишины начинает с края', () => {
    expect(stepTrack(list, 'a', 1)).toBe('b');
    expect(stepTrack(list, 'c', 1)).toBe('a');
    expect(stepTrack(list, 'a', -1)).toBe('c');
    expect(stepTrack(list, 'off', 1)).toBe('a');
    expect(stepTrack(list, 'off', -1)).toBe('c');
    expect(stepTrack([], 'a', 1)).toBe('off');
  });
});
