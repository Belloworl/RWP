import type { FastifyInstance } from 'fastify';
import { pool } from '../db.js';
import { badRequest, notFound } from '../errors.js';
import { estimate, type PrintParams } from '../pricing.js';
import { bearer, errorResponses } from '../schemas.js';
import { stlVolumeCm3 } from '../stl.js';

const EXTENSIONS = ['.stl', '.obj', '.3mf'];

export interface ModelRow {
  id: string;
  file_name: string;
  size_bytes: string;
  volume_cm3: number | null;
}

export async function findOwnModel(id: string, userId: number) {
  const { rows } = await pool.query<ModelRow>('SELECT id, file_name, size_bytes, volume_cm3 FROM models WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rows[0]) throw notFound('Модель не найдена, загрузите файл ещё раз');
  return rows[0];
}

export async function modelRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.post(
    '/models',
    {
      // multipart разбирается в обработчике; схема тела нужна только для Swagger
      validatorCompiler: () => () => true,
      schema: {
        tags: ['models'],
        summary: 'Загрузить файл модели',
        description: 'STL, OBJ или 3MF до 100 МБ. Для STL считается объём модели — по нему расчёт стоимости точнее.',
        security: bearer,
        consumes: ['multipart/form-data'],
        body: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
        response: { 201: { description: 'Файл сохранён', $ref: 'Model#' }, ...errorResponses(400, 401, 413) },
      },
    },
    async (request, reply) => {
      const part = await request.file();
      if (!part) throw badRequest('Приложите файл модели в поле file');
      const fileName = part.filename.split(/[\\/]/).pop() ?? '';
      const extension = fileName.slice(fileName.lastIndexOf('.')).toLowerCase();
      if (!EXTENSIONS.includes(extension)) throw badRequest('Подходят только файлы STL, OBJ и 3MF');

      const content = await part.toBuffer();
      if (content.length === 0) throw badRequest('Файл пустой');
      const volume = extension === '.stl' ? stlVolumeCm3(content) : null;

      // неиспользованные загрузки старше суток больше не нужны
      await pool.query(
        "DELETE FROM models m WHERE m.user_id = $1 AND m.created_at < now() - interval '1 day' AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.model_id = m.id)",
        [request.user.sub],
      );
      const { rows } = await pool.query<{ id: string }>(
        'INSERT INTO models (user_id, file_name, size_bytes, volume_cm3, content) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [request.user.sub, fileName, content.length, volume, content],
      );
      return reply.status(201).send({ id: rows[0].id, fileName, sizeBytes: content.length, volumeCm3: volume });
    },
  );

  app.post(
    '/estimates',
    {
      schema: {
        tags: ['models'],
        summary: 'Рассчитать стоимость и срок печати',
        security: bearer,
        body: { $ref: 'PrintParams#' },
        response: { 200: { $ref: 'Estimate#' }, ...errorResponses(400, 401, 404) },
      },
    },
    async (request) => {
      const body = request.body as PrintParams & { modelId: string };
      const model = await findOwnModel(body.modelId, request.user.sub);
      return estimate({ sizeBytes: Number(model.size_bytes), volumeCm3: model.volume_cm3 }, body);
    },
  );
}
