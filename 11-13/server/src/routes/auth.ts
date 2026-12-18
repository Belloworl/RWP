import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { pool, withTransaction } from '../db.js';
import { badRequest, conflict, unauthorized } from '../errors.js';
import { hashPassword, hashResetToken, newResetToken, verifyPassword } from '../passwords.js';
import { errorResponses } from '../schemas.js';
import { findUserByEmail, isUniqueViolation, publicUser, type UserRow } from '../users.js';

const limited = { rateLimit: { max: 20, timeWindow: '1 minute' } };
const password = { type: 'string', minLength: 8, maxLength: 200 };
const email = { type: 'string', format: 'email', maxLength: 200 };

export async function authRoutes(app: FastifyInstance) {
  const issue = (user: UserRow) => ({ token: app.jwt.sign({ sub: user.id, role: user.role }), user: publicUser(user) });

  app.post(
    '/register',
    {
      config: limited,
      schema: {
        tags: ['auth'],
        summary: 'Регистрация клиента',
        body: {
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            email,
            phone: { type: 'string', maxLength: 30, default: '' },
            password,
          },
        },
        response: { 201: { description: 'Аккаунт создан', $ref: 'AuthResult#' }, ...errorResponses(400, 409, 429) },
      },
    },
    async (request, reply) => {
      const body = request.body as { name: string; email: string; phone: string; password: string };
      try {
        const { rows } = await pool.query<UserRow>(
          'INSERT INTO users (name, email, phone, password_hash) VALUES ($1, $2, $3, $4) RETURNING *',
          [body.name.trim(), body.email.trim().toLowerCase(), body.phone.trim(), await hashPassword(body.password)],
        );
        return reply.status(201).send(issue(rows[0]));
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('Аккаунт с такой почтой уже есть');
        throw error;
      }
    },
  );

  app.post(
    '/login',
    {
      config: limited,
      schema: {
        tags: ['auth'],
        summary: 'Вход по почте и паролю',
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: { email, password: { type: 'string', minLength: 1, maxLength: 200 } },
        },
        response: { 200: { description: 'Токен и профиль', $ref: 'AuthResult#' }, ...errorResponses(400, 401, 429) },
      },
    },
    async (request) => {
      const body = request.body as { email: string; password: string };
      const user = await findUserByEmail(body.email);
      if (!user || !(await verifyPassword(body.password, user.password_hash))) throw unauthorized('Неверная почта или пароль');
      return issue(user);
    },
  );

  app.post(
    '/forgot-password',
    {
      config: limited,
      schema: {
        tags: ['auth'],
        summary: 'Запросить ссылку для смены пароля',
        description:
          'Ответ одинаковый независимо от того, есть ли аккаунт. Отправка писем не подключена: при `DEMO_RESET_TOKENS=true` токен возвращается в поле `demoResetToken`.',
        body: { type: 'object', required: ['email'], properties: { email } },
        response: {
          200: {
            type: 'object',
            properties: { message: { type: 'string' }, demoResetToken: { type: 'string', description: 'Только в демо-режиме' } },
          },
          ...errorResponses(400, 429),
        },
      },
    },
    async (request) => {
      const user = await findUserByEmail((request.body as { email: string }).email);
      let token: string | undefined;
      if (user) {
        token = newResetToken();
        await pool.query("INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [
          hashResetToken(token),
          user.id,
        ]);
      }
      return {
        message: 'Если аккаунт существует, ссылка для смены пароля отправлена',
        ...(config.demoResetTokens && token ? { demoResetToken: token } : {}),
      };
    },
  );

  app.post(
    '/reset-password',
    {
      config: limited,
      schema: {
        tags: ['auth'],
        summary: 'Задать новый пароль по токену из письма',
        body: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string', minLength: 1 }, password } },
        response: { 204: { description: 'Пароль изменён', type: 'null' }, ...errorResponses(400, 429) },
      },
    },
    async (request, reply) => {
      const body = request.body as { token: string; password: string };
      await withTransaction(async (client) => {
        const { rows } = await client.query<{ user_id: number }>(
          'UPDATE password_reset_tokens SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id',
          [hashResetToken(body.token)],
        );
        if (!rows[0]) throw badRequest('Ссылка недействительна или устарела');
        await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(body.password), rows[0].user_id]);
      });
      return reply.status(204).send();
    },
  );
}
