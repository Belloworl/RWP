import { describe, expect, it } from 'vitest';
import { HttpError } from '../src/errors.js';
import { calculateEstimate, type PrintParams } from '../src/pricing.js';
import { materials, pricing } from './fixtures.js';

const cube = { sizeBytes: 684, volumeCm3: 8 };
const noVolume = (megabytes: number) => ({ sizeBytes: megabytes * 1024 * 1024, volumeCm3: null });
const params = (overrides: Partial<PrintParams> = {}): PrintParams => ({ material: 'PLA', layer: 0.2, infill: 20, quantity: 1, ...overrides });
const calc = (model: { sizeBytes: number; volumeCm3: number | null }, overrides: Partial<PrintParams> = {}, now?: Date) =>
  calculateEstimate(model, params(overrides), materials, pricing, now);

describe('calculateEstimate: расчёт по объёму модели', () => {
  it('считает вес, время и цену для сплошной печати 10 кубов', () => {
    // 8 см³ × 1,24 г/см³ × 10 шт = 99 г; 99 / 15 г/ч = 6,5 ч; 99×3 + 6,5×60 + 150 = 837 → 840
    expect(calc(cube, { infill: 100, quantity: 10 })).toMatchObject({ grams: 99, hours: 6.5, price: 840, precise: true });
  });

  it('оставляет четверть объёма на стенки при нулевом заполнении', () => {
    expect(calc({ sizeBytes: 1, volumeCm3: 100 }, { infill: 0 }).grams).toBe(31);
  });

  it('увеличивает расход с ростом заполнения и количества', () => {
    const base = calc(cube, { quantity: 10 });
    expect(calc(cube, { quantity: 10, infill: 60 }).grams).toBeGreaterThan(base.grams);
    expect(calc(cube, { quantity: 20 }).grams).toBeGreaterThan(base.grams);
  });

  it('учитывает плотность и цену материала', () => {
    const pla = calc({ sizeBytes: 1, volumeCm3: 100 }, { infill: 100 });
    const abs = calc({ sizeBytes: 1, volumeCm3: 100 }, { infill: 100, material: 'ABS' });
    expect(pla.grams).toBe(124);
    expect(abs.grams).toBe(104);
    expect(abs.price).toBe(Math.round((104 * 4.5 + abs.hours * 60 + 150) / 10) * 10);
  });

  it('печатает тонким слоем дольше и дороже', () => {
    const fine = calc({ sizeBytes: 1, volumeCm3: 100 }, { layer: 0.1 });
    const draft = calc({ sizeBytes: 1, volumeCm3: 100 }, { layer: 0.3 });
    expect(fine.hours).toBeGreaterThan(draft.hours);
    expect(fine.price).toBeGreaterThan(draft.price);
  });

  it('не опускается ниже 1 г и получаса', () => {
    expect(calc({ sizeBytes: 1, volumeCm3: 0.02 })).toMatchObject({ grams: 1, hours: 0.5, price: 180 });
  });

  it('округляет время до получаса, а цену до 10 ₽', () => {
    const result = calc({ sizeBytes: 1, volumeCm3: 57 }, { infill: 35 });
    expect(result.hours * 2).toBe(Math.round(result.hours * 2));
    expect(result.price % 10).toBe(0);
  });
});

describe('calculateEstimate: оценка по размеру файла', () => {
  it('помечает расчёт как неточный', () => {
    expect(calc(noVolume(3)).precise).toBe(false);
  });

  it('берёт 50 г на мегабайт с поправкой на заполнение', () => {
    // 3 МБ × 50 = 150 г; × (0,35 + 0,65 × 0,2) = 72 г
    expect(calc(noVolume(3)).grams).toBe(72);
  });

  it('ограничивает оценку снизу и сверху', () => {
    expect(calc({ sizeBytes: 10, volumeCm3: null }, { infill: 100 }).grams).toBe(5);
    expect(calc(noVolume(100), { infill: 100 }).grams).toBe(2000);
  });
});

describe('calculateEstimate: срок готовности', () => {
  const now = new Date('2026-11-10T15:30:00Z');

  it('короткая печать готова через день к 9:00 UTC', () => {
    // день на проверку модели + день на печать до 10 часов
    expect(calc(cube, {}, now).readyAt).toBe('2026-11-12T09:00:00.000Z');
  });

  it('добавляет день на каждые начатые 10 часов печати', () => {
    const long = calc({ sizeBytes: 1, volumeCm3: 400 }, { infill: 100 }, now);
    expect(long.hours).toBe(33);
    expect(long.readyAt).toBe('2026-11-15T09:00:00.000Z');
  });

  it('переходит через границу месяца', () => {
    expect(calc(cube, {}, new Date('2026-11-30T23:00:00Z')).readyAt).toBe('2026-12-02T09:00:00.000Z');
  });
});

describe('calculateEstimate: проверка параметров', () => {
  const rejects = (overrides: Partial<PrintParams>, message: string) => {
    let error: unknown;
    try {
      calc(cube, overrides);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).statusCode).toBe(400);
    expect((error as HttpError).message).toBe(message);
  };

  it('отклоняет неизвестный материал', () => rejects({ material: 'WOOD' }, 'Неизвестный материал'));
  it('отклоняет цвет, которого нет у материала', () => rejects({ color: 'Серый' }, 'Этого цвета нет для выбранного материала'));
  it('отклоняет недоступную высоту слоя', () => rejects({ layer: 0.25 }, 'Недоступная высота слоя'));

  it('принимает цвет из списка материала', () => {
    expect(calc(cube, { color: 'Чёрный' }).grams).toBeGreaterThan(0);
  });
});
