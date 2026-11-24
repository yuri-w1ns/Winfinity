import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PHRASES, phraseText } from '../lib/phrases';

describe('быстрые фразы', () => {
  it('список совпадает с проверкой в базе', () => {
    const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');
    // Последняя версия проверки в схеме — действующая.
    const list = [...sql.matchAll(/emoji not in \(([^)]*)\)/g)].at(-1)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
    expect(list).toEqual(PHRASES.map((p) => p.emoji));
  });

  it('неизвестная фраза читается как «Красава!»', () => {
    expect(phraseText('👀')).toBe('Ты где? Серия ждёт');
    expect(phraseText('💩')).toBe('Красава!');
  });
});
