import { describe, it, expect } from 'vitest';
import { guessDeed } from '../lib/deedGuess';

describe('guessDeed', () => {
  it('угадывает характеристику по словам', () => {
    expect(guessDeed('Пробежка 5 км').stat).toBe('strength');
    expect(guessDeed('Тренировка в зале').stat).toBe('strength');
    expect(guessDeed('Прочитать 20 страниц').stat).toBe('mind');
    expect(guessDeed('Доделать проект').stat).toBe('success');
    expect(guessDeed('Сдать отчёт').stat).toBe('success');
  });
  it('не путает «зал» внутри других слов', () => {
    expect(guessDeed('Сказал маме спасибо').stat).toBe(null);
  });
  it('оценивает размер дела', () => {
    expect(guessDeed('Стакан воды утром')).toMatchObject({ size: 'small', xp: 10 });
    expect(guessDeed('Тренировка в зале')).toMatchObject({ size: 'big', xp: 40 });
    expect(guessDeed('Прочитать 20 страниц')).toMatchObject({ size: 'normal', xp: 20 });
    expect(guessDeed('')).toMatchObject({ stat: null, size: 'normal' });
  });
});
