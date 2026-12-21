// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { GLASS_PRESET, refractionField, resolveRadius, isLiquidGlassSupported, attachLiquidGlass } from '../lib/liquidGlass';

describe('liquidGlass: поле преломления', () => {
  const field = refractionField(200, 100, 20, 1000, 800);
  const at = (x, y) => {
    const i = y * field.width + x;
    return [field.dx[i], field.dy[i]];
  };

  it('карта в 2× размере элемента', () => {
    expect(field.width).toBe(400);
    expect(field.height).toBe(200);
  });

  it('середина панели не искажается (warp выключен)', () => {
    const [dx, dy] = at(200, 100);
    expect(Math.abs(dx)).toBeLessThan(0.01);
    expect(Math.abs(dy)).toBeLessThan(0.01);
  });

  it('у правого края фон сдвигается наружу, вправо', () => {
    const [dx] = at(399, 100);
    expect(dx).toBeGreaterThan(5);
  });

  it('scale покрывает самый большой сдвиг', () => {
    let maxAbs = 0;
    for (let i = 0; i < field.dx.length; i++) maxAbs = Math.max(maxAbs, Math.abs(field.dx[i]), Math.abs(field.dy[i]));
    expect(field.scale).toBeCloseTo(maxAbs * 2, 3);
  });

  it('прозрачная кромка: 1 у края, почти 0 в середине', () => {
    const f = refractionField(200, 100, 20, 1000, 800, { ...GLASS_PRESET, clearEdge: 10 });
    expect(f.clear[100 * f.width + f.width - 1]).toBeGreaterThan(0.9);
    expect(f.clear[100 * f.width + 200]).toBeLessThan(0.01);
  });

  it('большие панели считаются грубее, но не больше 1400 px по длинной стороне', () => {
    const big = refractionField(1400, 900, 32, 1440, 900);
    expect(Math.max(big.width, big.height)).toBeLessThanOrEqual(1400);
  });
});

describe('liquidGlass: служебное', () => {
  it('радиус в процентах считается от меньшей стороны', () => {
    expect(resolveRadius('50%', 200, 100)).toBe(50);
    expect(resolveRadius('32px', 200, 100)).toBe(32);
  });

  it('вне Chromium (jsdom) эффект не включается и ничего не ломает', () => {
    expect(isLiquidGlassSupported()).toBe(false);
    const el = document.createElement('div');
    const detach = attachLiquidGlass(el);
    expect(el.style.backdropFilter).toBe('');
    expect(() => detach()).not.toThrow();
  });
});

describe('liquidGlass: третья тема', () => {
  it('«Жидкое стекло» — отдельный стиль, «Стекло» остаётся по умолчанию', async () => {
    const { STYLES, getStyle } = await import('../lib/appearance');
    expect(STYLES.map((s) => s.id)).toEqual(['glass', 'neu', 'liquid']);
    localStorage.removeItem('winfinity_style');
    expect(getStyle()).toBe('glass');
  });
});
