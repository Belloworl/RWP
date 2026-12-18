import type { FastifyInstance } from 'fastify';
import { getPricing, listMaterials } from '../pricing.js';

export async function catalogRoutes(app: FastifyInstance) {
  app.get(
    '/materials',
    {
      schema: {
        tags: ['catalog'],
        summary: 'Материалы, цвета и цена за грамм',
        response: { 200: { type: 'array', items: { $ref: 'Material#' } } },
      },
    },
    () => listMaterials(),
  );

  app.get(
    '/pricing',
    {
      schema: {
        tags: ['catalog'],
        summary: 'Тарифы и доступные высоты слоя',
        response: { 200: { $ref: 'Pricing#' } },
      },
    },
    () => getPricing(),
  );
}
