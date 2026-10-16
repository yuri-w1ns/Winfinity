import { it, expect } from 'vitest';
import { getInitials } from '../utils/initials';
import { STATS, STAT_LABELS } from '../data/stats';
import { STAT_KEYS } from '../lib/gameRules';

it('getInitials: первая буква, заглушка и эмодзи целиком', () => {
  expect(getInitials('  юрий')).toBe('Ю');
  expect(getInitials('')).toBe('W');
  expect(getInitials(null)).toBe('W');
  expect(getInitials('🎵beats')).toBe('🎵');
});

it('характеристики в data/stats совпадают с правилами игры', () => {
  expect(STATS.map((s) => s.id)).toEqual(STAT_KEYS);
  expect(STAT_LABELS.mind).toBe('🧠 Разум');
});
