import { describe, it, expect, afterEach } from 'vitest';
import { noteToRow, sortNotesByPosition, dbFeatures } from '../lib/dbSync';

const note = (id, position, createdAt = '2026-11-01T00:00:00Z') => ({ id, title: id, content: 'x', createdAt, position });

describe('порядок заметок', () => {
  afterEach(() => { dbFeatures.notePosition = false; });

  it('без миграции position в базу не уходит', () => {
    expect(noteToRow(note('a', 2), 'u')).not.toHaveProperty('position');
  });
  it('после миграции уходит', () => {
    dbFeatures.notePosition = true;
    expect(noteToRow(note('a', 2), 'u').position).toBe(2);
  });
  it('сортировка: без места сверху (свежие первыми), дальше по position', () => {
    const list = [note('b', 1), note('old', null, '2026-10-01T00:00:00Z'), note('a', 0), note('new', null, '2026-11-03T00:00:00Z')];
    expect(sortNotesByPosition(list).map((n) => n.id)).toEqual(['new', 'old', 'a', 'b']);
  });
});
