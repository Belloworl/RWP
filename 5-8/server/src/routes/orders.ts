import type { FastifyInstance } from 'fastify';
import { pool, withTransaction } from '../db.js';
import { notFound } from '../errors.js';
import { estimate, type PrintParams } from '../pricing.js';
import { bearer, errorResponses } from '../schemas.js';
import { findOwnModel } from './models.js';

export const STATUSES = ['new', 'queued', 'printing', 'done'] as const;
export type Status = (typeof STATUSES)[number];

interface OrderRow {
  id: number;
  model_id: string | null;
  file_name: string;
  material_id: string;
  color: string;
  layer: string;
  infill: number;
  quantity: number;
  comment: string;
  status: Status;
  grams: number;
  hours: string;
  price: number;
  created_at: Date;
  ready_at: Date;
  history: Partial<Record<Status, string>>;
  client_id?: number;
  client_name?: string;
  client_email?: string;
}

export const ORDER_SELECT = `
  SELECT o.*, COALESCE(json_object_agg(h.status, h.at) FILTER (WHERE h.status IS NOT NULL), '{}') AS history
  FROM orders o
  LEFT JOIN order_status_history h ON h.order_id = o.id`;

export function toOrder(row: OrderRow) {
  return {
    id: row.id,
    fileName: row.file_name,
    hasFile: row.model_id !== null,
    material: row.material_id,
    color: row.color,
    layer: Number(row.layer),
    infill: row.infill,
    quantity: row.quantity,
    comment: row.comment,
    status: row.status,
    grams: row.grams,
    hours: Number(row.hours),
    price: row.price,
    createdAt: row.created_at.toISOString(),
    readyAt: row.ready_at.toISOString(),
    history: STATUSES.map((status) => ({ status, at: row.history[status] ? new Date(row.history[status]).toISOString() : null })),
    ...(row.client_id ? { client: { id: row.client_id, name: row.client_name, email: row.client_email } } : {}),
  };
}

const idParams = { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } };

export async function orderRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  const findOwn = async (id: number, userId: number) => {
    const { rows } = await pool.query<OrderRow>(`${ORDER_SELECT} WHERE o.id = $1 AND o.user_id = $2 GROUP BY o.id`, [id, userId]);
    if (!rows[0]) throw notFound('Заказ не найден');
    return rows[0];
  };

  app.get(
    '/',
    {
      schema: {
        tags: ['orders'],
        summary: 'Мои заказы, новые сверху',
        security: bearer,
        response: { 200: { type: 'array', items: { $ref: 'Order#' } }, ...errorResponses(401) },
      },
    },
    async (request) => {
      const { rows } = await pool.query<OrderRow>(`${ORDER_SELECT} WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC`, [request.user.sub]);
      return rows.map(toOrder);
    },
  );

  app.post(
    '/',
    {
      schema: {
        tags: ['orders'],
        summary: 'Отправить заявку на печать',
        description: 'Стоимость и срок сервер считает сам по загруженной модели — так же, как `/api/estimates`.',
        security: bearer,
        body: {
          type: 'object',
          required: ['modelId', 'material', 'color', 'layer', 'infill', 'quantity'],
          properties: {
            modelId: { type: 'string', format: 'uuid' },
            material: { type: 'string', example: 'PLA' },
            color: { type: 'string', example: 'Белый' },
            layer: { type: 'number', example: 0.2 },
            infill: { type: 'integer', minimum: 0, maximum: 100, example: 20 },
            quantity: { type: 'integer', minimum: 1, maximum: 500, example: 1 },
            comment: { type: 'string', maxLength: 1000, default: '' },
          },
        },
        response: { 201: { description: 'Заказ создан', $ref: 'Order#' }, ...errorResponses(400, 401, 404) },
      },
    },
    async (request, reply) => {
      const body = request.body as PrintParams & { modelId: string; color: string; comment: string };
      const userId = request.user.sub;
      const model = await findOwnModel(body.modelId, userId);

      const id = await withTransaction(async (client) => {
        const result = await estimate({ sizeBytes: Number(model.size_bytes), volumeCm3: model.volume_cm3 }, body, client);
        const { rows } = await client.query<{ id: number }>(
          `INSERT INTO orders (user_id, model_id, file_name, material_id, color, layer, infill, quantity, comment, grams, hours, price, ready_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
          [userId, model.id, model.file_name, body.material, body.color, body.layer, body.infill, body.quantity, body.comment.trim(), result.grams, result.hours, result.price, result.readyAt],
        );
        await client.query("INSERT INTO order_status_history (order_id, status) VALUES ($1, 'new')", [rows[0].id]);
        return rows[0].id;
      });

      return reply.status(201).send(toOrder(await findOwn(id, userId)));
    },
  );

  app.get(
    '/:id',
    {
      schema: {
        tags: ['orders'],
        summary: 'Заказ с параметрами и историей статусов',
        security: bearer,
        params: idParams,
        response: { 200: { $ref: 'Order#' }, ...errorResponses(401, 404) },
      },
    },
    async (request) => toOrder(await findOwn((request.params as { id: number }).id, request.user.sub)),
  );

  app.get(
    '/:id/file',
    {
      schema: {
        tags: ['orders'],
        summary: 'Скачать файл модели заказа',
        security: bearer,
        params: idParams,
        produces: ['application/octet-stream'],
        response: { 200: { description: 'Файл модели', type: 'string', format: 'binary' }, ...errorResponses(401, 404) },
      },
    },
    async (request, reply) => {
      const { rows } = await pool.query<{ file_name: string; content: Buffer }>(
        'SELECT m.file_name, m.content FROM orders o JOIN models m ON m.id = o.model_id WHERE o.id = $1 AND o.user_id = $2',
        [(request.params as { id: number }).id, request.user.sub],
      );
      if (!rows[0]) throw notFound('Файл модели не найден');
      return reply
        .header('Content-Type', 'application/octet-stream')
        .header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(rows[0].file_name)}`)
        .send(rows[0].content);
    },
  );
}
