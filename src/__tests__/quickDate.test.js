import { describe, it, expect } from 'vitest';
import { parseQuickDate, quickDateLabel } from '../lib/quickDate';

const today = '2026-11-12'; // четверг
const p = (s) => parseQuickDate(s, today);

describe('быстрый ввод даты', () => {
  it('завтра / послезавтра / сегодня, слово убирается из названия', () => {
    expect(p('завтра бег в 7')).toMatchObject({ dueDate: '2026-11-13', title: 'бег в 7' });
    expect(p('Послезавтра зал')).toMatchObject({ dueDate: '2026-11-14', title: 'зал' });
    expect(p('купить хлеб сегодня')).toMatchObject({ dueDate: today, title: 'купить хлеб' });
  });

  it('через N дней и через неделю', () => {
    expect(p('отчёт через 3 дня').dueDate).toBe('2026-11-15');
    expect(p('отчёт через неделю').dueDate).toBe('2026-11-19');
  });

  it('дни недели: ближайший, сегодня тоже подходит', () => {
    expect(p('созвон в пт')).toMatchObject({ dueDate: '2026-11-13', title: 'созвон' });
    expect(p('во вторник зал').dueDate).toBe('2026-11-17');
    expect(p('в четверг бит').dueDate).toBe(today);
    expect(p('на выходных уборка').dueDate).toBe('2026-11-14');
  });

  it('дата числом и словом; прошедшая — на следующий год', () => {
    expect(p('ДР мамы 15 ноября').dueDate).toBe('2026-11-15');
    expect(p('отпуск 3 янв').dueDate).toBe('2027-01-03');
    expect(p('сдать 20.12').dueDate).toBe('2026-12-20');
    expect(p('сдать 31.02')).toBeNull();
  });

  it('повторы делают привычку', () => {
    expect(p('зарядка каждый день')).toMatchObject({ repeatDays: [0, 1, 2, 3, 4, 5, 6], title: 'зарядка', dueDate: null });
    expect(p('английский по будням').repeatDays).toEqual([1, 2, 3, 4, 5]);
    expect(p('зал по понедельникам').repeatDays).toEqual([1]);
    expect(p('бит каждую пятницу').repeatDays).toEqual([5]);
  });

  it('не путает похожие слова и голое слово без дела', () => {
    expect(p('встреча с другом')).toBeNull();
    expect(p('сварить пасту')).toBeNull();
    expect(p('завтра')).toBeNull();
    expect(p('прочитать 10 страниц')).toBeNull();
  });

  it('подпись подсказки', () => {
    expect(quickDateLabel(p('завтра бег'), today)).toBe('завтра, пт 13 ноября');
    expect(quickDateLabel(p('бег по будням'), today)).toBe('по будням');
  });
});

describe('быстрый ввод даты: числа, которые не даты', () => {
  it('дроби, версии и объёмы остаются в названии', () => {
    expect(p('Выпить 1.5 литра воды')).toBeNull();
    expect(p('Пройти 2/3 курса')).toBeNull();
    expect(p('Обновить до 1.2.3')).toBeNull();
    expect(p('Пробежать 2.5 км')).toBeNull();
  });
  it('дата числом в конце фразы или с предлогом', () => {
    expect(p('сдать 20.12')).toMatchObject({ dueDate: '2026-12-20', title: 'сдать' });
    expect(p('сдать отчёт до 20.12 обязательно')).toMatchObject({ dueDate: '2026-12-20', title: 'сдать отчёт обязательно' });
    expect(p('билеты к 5.01')).toMatchObject({ dueDate: '2027-01-05' });
  });
});
