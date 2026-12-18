import { describe, expect, it } from 'vitest';
import { toOrder } from '../src/routes/orders.js';

const row = {
  id: 1042,
  model_id: null,
  file_name: 'корпус.stl',
  material_id: 'PLA',
  color: 'Белый',
  layer: '0.20',
  infill: 20,
  quantity: 1,
  comment: '',
  status: 'printing' as const,
  grams: 86,
  hours: '6.0',
  price: 770,
  created_at: new Date('2026-11-10T10:12:00Z'),
  ready_at: new Date('2026-11-14T09:00:00Z'),
  history: { new: '2026-11-10T10:12:00+00:00', queued: '2026-11-10T11:40:00+00:00', printing: '2026-11-13T09:30:00+00:00' },
};

describe('toOrder', () => {
  it('приводит числовые строки PostgreSQL к числам', () => {
    const order = toOrder(row);
    expect(order.layer).toBe(0.2);
    expect(order.hours).toBe(6);
  });

  it('всегда отдаёт четыре шага истории по порядку, ненаступившие — с null', () => {
    expect(toOrder(row).history).toEqual([
      { status: 'new', at: '2026-11-10T10:12:00.000Z' },
      { status: 'queued', at: '2026-11-10T11:40:00.000Z' },
      { status: 'printing', at: '2026-11-13T09:30:00.000Z' },
      { status: 'done', at: null },
    ]);
  });

  it('отдаёт даты в ISO и отмечает, есть ли файл', () => {
    expect(toOrder(row)).toMatchObject({ createdAt: '2026-11-10T10:12:00.000Z', readyAt: '2026-11-14T09:00:00.000Z', hasFile: false });
    expect(toOrder({ ...row, model_id: 'd9e2c0a6-8ca5-4515-bf52-ee61f975909e' }).hasFile).toBe(true);
  });

  it('добавляет клиента только когда он выбран запросом', () => {
    expect(toOrder(row)).not.toHaveProperty('client');
    expect(toOrder({ ...row, client_id: 1, client_name: 'Анна К.', client_email: 'anna@example.com' }).client).toEqual({
      id: 1,
      name: 'Анна К.',
      email: 'anna@example.com',
    });
  });
});
