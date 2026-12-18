import type { Estimate, Material, Model, Order, Pricing, User } from '../src/lib/types';

export const user: User = { id: 1, name: 'Анна К.', email: 'anna@example.com', phone: '+7 900 123-45-67', role: 'client' };

export const materials: Material[] = [
  { id: 'PLA', title: 'PLA', description: 'Доступный пластик', pricePerGram: 3, density: 1.24, colors: ['Белый', 'Чёрный', 'Серый'], uses: ['Прототипы'] },
  { id: 'ABS', title: 'ABS', description: 'Термостойкий пластик', pricePerGram: 4.5, density: 1.04, colors: ['Серый', 'Чёрный'], uses: ['Корпуса'] },
];

export const pricing: Pricing = {
  setupFee: 150,
  hourRate: 60,
  layers: [
    { value: 0.1, speedGramsPerHour: 8, note: 'Максимальная детализация' },
    { value: 0.2, speedGramsPerHour: 15, note: 'Стандартное качество' },
    { value: 0.3, speedGramsPerHour: 22, note: 'Быстрая черновая печать' },
  ],
};

export const model: Model = { id: '0b0e7b1c-6f0a-4c59-9d52-3f6f3f3c1a11', fileName: 'куб.stl', sizeBytes: 684, volumeCm3: 8 };

export const estimate: Estimate = { grams: 99, hours: 6.5, price: 840, readyAt: '2026-11-17T09:00:00.000Z', precise: true };

export const order: Order = {
  id: 1042,
  fileName: 'корпус.stl',
  material: 'PLA',
  color: 'Белый',
  layer: 0.2,
  infill: 20,
  quantity: 1,
  comment: 'Поддержки убрать',
  status: 'printing',
  grams: 86,
  hours: 6,
  price: 770,
  createdAt: '2026-11-10T10:12:00.000Z',
  readyAt: '2026-11-14T09:00:00.000Z',
  history: [
    { status: 'new', at: '2026-11-10T10:12:00.000Z' },
    { status: 'queued', at: '2026-11-10T11:40:00.000Z' },
    { status: 'printing', at: '2026-11-13T09:30:00.000Z' },
    { status: 'done', at: null },
  ],
};

export const stlFile = (name = 'куб.stl', size?: number) => {
  const file = new File(['solid'], name, { type: 'model/stl' });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
};
