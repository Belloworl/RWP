import fastifyJwt from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyRequest } from 'fastify';
import { config } from './config.js';
import { forbidden, HttpError, unauthorized } from './errors.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { meRoutes } from './routes/me.js';
import { modelRoutes } from './routes/models.js';
import { orderRoutes } from './routes/orders.js';
import { sharedSchemas } from './schemas.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: number; role: 'client' | 'employee' };
    user: { sub: number; role: 'client' | 'employee' };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireEmployee: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export async function buildApp(options: { logger?: boolean } = {}) {
  // trustProxy: сервер стоит за nginx клиента, реальный IP приходит в X-Forwarded-For
  const app = Fastify({
    logger: options.logger ?? true,
    trustProxy: true,
    // example — подсказка для Swagger, валидатору о ней знать не нужно
    ajv: { customOptions: { keywords: ['example'] } },
  });

  for (const schema of sharedSchemas) app.addSchema(schema);

  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'PrintDesk API',
        version: '1.0.0',
        description:
          'API сервиса 3D-печати на заказ: регистрация и вход, загрузка моделей, расчёт стоимости, заказы и их статусы.\n\n' +
          'Защищённые методы принимают JWT из `/api/auth/login` в заголовке `Authorization: Bearer <token>`.',
      },
      tags: [
        { name: 'auth', description: 'Регистрация, вход, восстановление пароля' },
        { name: 'profile', description: 'Профиль текущего пользователя' },
        { name: 'catalog', description: 'Материалы и тарифы' },
        { name: 'models', description: 'Файлы 3D-моделей и расчёт стоимости' },
        { name: 'orders', description: 'Заказы клиента' },
        { name: 'admin', description: 'Методы для сотрудников' },
      ],
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
    refResolver: {
      buildLocalReference: (json, _baseUri, _fragment, index) => (typeof json.$id === 'string' ? json.$id : `def-${index}`),
    },
  });
  await app.register(fastifySwaggerUi, { routePrefix: '/docs' });

  await app.register(fastifyRateLimit, { global: false });
  await app.register(fastifyJwt, { secret: config.jwtSecret, sign: { expiresIn: '7d' } });
  await app.register(fastifyMultipart, { limits: { fileSize: config.maxFileSize, files: 1 } });

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
    } catch {
      throw unauthorized();
    }
  });
  app.decorate('requireEmployee', async (request: FastifyRequest) => {
    if (request.user.role !== 'employee') throw forbidden();
  });

  app.setErrorHandler((error: Error & { statusCode?: number; validation?: unknown; code?: string }, request, reply) => {
    const statusCode = error.code === 'FST_REQ_FILE_TOO_LARGE' ? 413 : (error.statusCode ?? 500);
    if (statusCode >= 500) request.log.error(error);
    const expected = error instanceof HttpError || error.validation || statusCode < 500;
    reply.status(statusCode).send({
      statusCode,
      error: statusNames[statusCode] ?? 'Error',
      message: statusCode === 413 ? 'Файл больше 100 МБ' : expected ? error.message : 'Внутренняя ошибка сервера',
    });
  });

  app.get('/api/health', { schema: { hide: true } }, async () => ({ status: 'ok' }));

  await app.register(
    async (api) => {
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(meRoutes, { prefix: '/me' });
      await api.register(catalogRoutes);
      await api.register(modelRoutes);
      await api.register(orderRoutes, { prefix: '/orders' });
      await api.register(adminRoutes, { prefix: '/admin' });
    },
    { prefix: '/api' },
  );

  return app;
}

const statusNames: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
};
