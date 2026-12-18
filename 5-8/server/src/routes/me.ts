import type { FastifyInstance } from 'fastify';
import { pool } from '../db.js';
import { badRequest, conflict, unauthorized } from '../errors.js';
import { hashPassword, verifyPassword } from '../passwords.js';
import { bearer, errorResponses } from '../schemas.js';
import { findUserById, isUniqueViolation, publicUser, type UserRow } from '../users.js';

export async function meRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/',
    {
      schema: {
        tags: ['profile'],
        summary: 'Текущий пользователь',
        security: bearer,
        response: { 200: { $ref: 'User#' }, ...errorResponses(401) },
      },
    },
    async (request) => {
      const user = await findUserById(request.user.sub);
      if (!user) throw unauthorized();
      return publicUser(user);
    },
  );

  app.patch(
    '/',
    {
      schema: {
        tags: ['profile'],
        summary: 'Изменить личные данные',
        security: bearer,
        body: {
          type: 'object',
          minProperties: 1,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            email: { type: 'string', format: 'email', maxLength: 200 },
            phone: { type: 'string', maxLength: 30 },
          },
        },
        response: { 200: { $ref: 'User#' }, ...errorResponses(400, 401, 409) },
      },
    },
    async (request) => {
      const body = request.body as { name?: string; email?: string; phone?: string };
      try {
        const { rows } = await pool.query<UserRow>(
          'UPDATE users SET name = COALESCE($2, name), email = COALESCE($3, email), phone = COALESCE($4, phone) WHERE id = $1 RETURNING *',
          [request.user.sub, body.name?.trim(), body.email?.trim().toLowerCase(), body.phone?.trim()],
        );
        if (!rows[0]) throw unauthorized();
        return publicUser(rows[0]);
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('Эта почта уже занята');
        throw error;
      }
    },
  );

  app.post(
    '/password',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['profile'],
        summary: 'Сменить пароль',
        security: bearer,
        body: {
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string', minLength: 1, maxLength: 200 },
            newPassword: { type: 'string', minLength: 8, maxLength: 200 },
          },
        },
        response: { 204: { description: 'Пароль изменён', type: 'null' }, ...errorResponses(400, 401, 429) },
      },
    },
    async (request, reply) => {
      const body = request.body as { currentPassword: string; newPassword: string };
      const user = await findUserById(request.user.sub);
      if (!user) throw unauthorized();
      if (!(await verifyPassword(body.currentPassword, user.password_hash))) throw badRequest('Текущий пароль указан неверно');
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(body.newPassword), user.id]);
      return reply.status(204).send();
    },
  );
}
