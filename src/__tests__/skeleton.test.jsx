// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TaskList from '../components/tasks/TaskList';

describe('скелетон списка задач', () => {
  it('пока идёт загрузка — скелетон, а не «Нет задач»', () => {
    const html = renderToStaticMarkup(<TaskList items={[]} loading />);
    expect(html).toContain('skeleton');
    expect(html).not.toContain('Нет задач');
  });
  it('после загрузки пустой список показывает «Нет задач»', () => {
    const html = renderToStaticMarkup(<TaskList items={[]} />);
    expect(html).toContain('Нет задач');
    expect(html).not.toContain('skeleton');
  });
});
