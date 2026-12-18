import type pg from 'pg';
import { pool } from './db.js';
import { badRequest } from './errors.js';

export interface Material {
  id: string;
  title: string;
  description: string;
  pricePerGram: number;
  density: number;
  colors: string[];
  uses: string[];
}

export interface Layer {
  value: number;
  speedGramsPerHour: number;
  note: string;
}

export interface Pricing {
  setupFee: number;
  hourRate: number;
  layers: Layer[];
}

export interface PrintParams {
  material: string;
  color?: string;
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

type Db = pg.Pool | pg.PoolClient;

export async function listMaterials(db: Db = pool): Promise<Material[]> {
  const { rows } = await db.query('SELECT * FROM materials ORDER BY position, id');
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    pricePerGram: Number(row.price_per_gram),
    density: Number(row.density),
    colors: row.colors,
    uses: row.uses,
  }));
}

export async function getPricing(db: Db = pool): Promise<Pricing> {
  const settings = (await db.query('SELECT setup_fee, hour_rate FROM pricing_settings')).rows[0];
  const layers = (await db.query('SELECT * FROM layer_heights ORDER BY value')).rows;
  return {
    setupFee: Number(settings.setup_fee),
    hourRate: Number(settings.hour_rate),
    layers: layers.map((row) => ({ value: Number(row.value), speedGramsPerHour: Number(row.speed_g_per_hour), note: row.note })),
  };
}

const PLA_DENSITY = 1.24;

type ModelInfo = { sizeBytes: number; volumeCm3: number | null };

export async function estimate(model: ModelInfo, params: PrintParams, db: Db = pool): Promise<Estimate> {
  const [materials, pricing] = await Promise.all([listMaterials(db), getPricing(db)]);
  return calculateEstimate(model, params, materials, pricing);
}

/** Сам расчёт без обращения к базе: каталог и тарифы приходят аргументами */
export function calculateEstimate(model: ModelInfo, params: PrintParams, materials: Material[], pricing: Pricing, now = new Date()): Estimate {
  const material = materials.find((item) => item.id === params.material);
  if (!material) throw badRequest('Неизвестный материал');
  if (params.color !== undefined && !material.colors.includes(params.color)) throw badRequest('Этого цвета нет для выбранного материала');
  const layer = pricing.layers.find((item) => item.value === params.layer);
  if (!layer) throw badRequest('Недоступная высота слоя');

  const precise = model.volumeCm3 !== null;
  const fill = params.infill / 100;
  // стенки и крышки печатаются сплошными, поэтому даже при 0 % часть объёма заполнена
  const perItem = precise
    ? model.volumeCm3! * material.density * (0.25 + 0.75 * fill)
    : Math.min(2000, Math.max(5, (model.sizeBytes / 1024 / 1024) * 50)) * (material.density / PLA_DENSITY) * (0.35 + 0.65 * fill);

  const grams = Math.max(1, Math.round(perItem * params.quantity));
  const hours = Math.max(0.5, Math.round((grams / layer.speedGramsPerHour) * 2) / 2);
  const price = Math.round((grams * material.pricePerGram + hours * pricing.hourRate + pricing.setupFee) / 10) * 10;

  const ready = new Date(now);
  ready.setUTCDate(ready.getUTCDate() + 1 + Math.ceil(hours / 10));
  ready.setUTCHours(9, 0, 0, 0);

  return { grams, hours, price, readyAt: ready.toISOString(), precise };
}
