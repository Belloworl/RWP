import type { FastifyInstance } from 'fastify';
import { pool, withTransaction } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { bearer, errorResponses } from '../schemas.js';
import { ORDER_SELECT, STATUSES, toOrder, type Status } from './orders.js';

const ADMIN_SELECT = ORDER_SELECT.replace('SELECT o.*,', 'SELECT o.*, u.id AS client_id, u.name AS client_name, u.email AS client_email,').concat(
  '\n  JOIN users u ON u.id = o.user_id',
);

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('onRequest', app.requireEmployee);

  app.get(
    '/orders',
    {
      schema: {
        tags: ['admin'],
        summary: 'Все заказы всех клиентов',
        security: bearer,
        querystring: { type: 'object', properties: { status: { type: 'string', enum: [...STATUSES] } } },
        response: { 200: { type: 'array', items: { $ref: 'Order#' } }, ...errorResponses(401, 403) },
      },
    },
    async (request) => {
      const { status } = request.query as { status?: Status };
      const { rows } = await pool.query(
        `${ADMIN_SELECT} WHERE ($1::text IS NULL OR o.status = $1) GROUP BY o.id, u.id ORDER BY o.created_at DESC`,
        [status ?? null],
      );
      return rows.map(toOrder);
    },
  );

  app.patch(
    '/orders/:id/status',
    {
      schema: {
        tags: ['admin'],
        summary: 'Перевести заказ в следующий статус',
        description: 'Статус меняется только вперёд: new → queued → printing → done. Пропущенные шаги отмечаются тем же временем.',
        security: bearer,
        params: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
        body: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: [...STATUSES] } } },
        response: { 200: { $ref: 'Order#' }, ...errorResponses(400, 401, 403, 404, 409) },
      },
    },
    async (request) => {
      const { id } = request.params as { id: number };
      const { status } = request.body as { status: Status };

      await withTransaction(async (client) => {
        const { rows } = await client.query<{ status: Status }>('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
        if (!rows[0]) throw notFound('Заказ не найден');
        const from = STATUSES.indexOf(rows[0].status);
        const to = STATUSES.indexOf(status);
        if (to <= from) throw conflict('Статус можно менять только вперёд');
        await client.query('UPDATE orders SET status = $2 WHERE id = $1', [id, status]);
        for (const step of STATUSES.slice(from + 1, to + 1)) {
          await client.query('INSERT INTO order_status_history (order_id, status) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, step]);
        }
      });

      const { rows } = await pool.query(`${ADMIN_SELECT} WHERE o.id = $1 GROUP BY o.id, u.id`, [id]);
      return toOrder(rows[0]);
    },
  );
}
