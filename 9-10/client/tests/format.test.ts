import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatLayer, formatMaterial, formatMoney, formatNumber } from '../src/lib/format';

// Intl ставит между разрядами неразрывный пробел
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('форматирование', () => {
  it('formatMoney разделяет разряды и добавляет знак рубля', () => {
    expect(plain(formatMoney(770))).toBe('770 ₽');
    expect(plain(formatMoney(1170))).toBe('1 170 ₽');
    expect(plain(formatMoney(1234560))).toBe('1 234 560 ₽');
  });

  it('formatNumber использует запятую и не больше одного знака после неё', () => {
    expect(formatNumber(6.5)).toBe('6,5');
    expect(formatNumber(6)).toBe('6');
    expect(formatNumber(2.861)).toBe('2,9');
  });

  it('formatLayer пишет высоту слоя в миллиметрах', () => {
    expect(formatLayer(0.2)).toBe('0,2 мм');
  });

  it('formatMaterial пишет цвет со строчной буквы', () => {
    expect(formatMaterial('PETG', 'Чёрный')).toBe('PETG чёрный');
  });

  it('formatDate пишет день и месяц словами', () => {
    expect(formatDate('2026-11-14T09:00:00.000Z')).toBe('14 ноября');
  });

  it('formatDateTime добавляет время', () => {
    const text = formatDateTime('2026-11-13T09:30:00.000Z');
    expect(text).toContain('13 нояб');
    expect(text).toContain('09:30');
  });
});
