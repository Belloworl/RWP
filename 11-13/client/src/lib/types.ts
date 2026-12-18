export type Status = 'new' | 'queued' | 'printing' | 'done';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'client' | 'employee';
}

export interface HistoryStep {
  status: Status;
  /** ISO-дата перехода в статус; null — ещё не наступил */
  at: string | null;
}

export interface Order {
  id: number;
  fileName: string;
  material: string;
  color: string;
  layer: number;
  infill: number;
  quantity: number;
  comment: string;
  status: Status;
  grams: number;
  hours: number;
  price: number;
  createdAt: string;
  readyAt: string;
  history: HistoryStep[];
}

export interface Material {
  id: string;
  title: string;
  description: string;
  pricePerGram: number;
  density: number;
  colors: string[];
  uses: string[];
}

export interface Pricing {
  setupFee: number;
  hourRate: number;
  layers: { value: number; speedGramsPerHour: number; note: string }[];
}

export interface Model {
  id: string;
  fileName: string;
  sizeBytes: number;
  volumeCm3: number | null;
}

export interface PrintParams {
  modelId: string;
  material: string;
  layer: number;
  infill: number;
  quantity: number;
}

export interface Estimate {
  grams: number;
  hours: number;
  price: number;
  readyAt: string;
  /** true — вес посчитан по объёму модели, false — оценён по размеру файла */
  precise: boolean;
}
