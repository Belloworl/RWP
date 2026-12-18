import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../src/passwords.js';

// База подменяется: проверяется поведение HTTP-слоя, а не SQL
const query = vi.hoisted(() => vi.fn());
vi.mock('../src/db.js', () => ({
  pool: { query },
  withTransaction: vi.fn(async (run: (client: { query: typeof query }) => unknown) => run({ query })),
}));

const { buildApp } = await import('../src/app.js');

const anna = { id: 1, name: 'Анна К.', email: 'anna@example.com', phone: '+7 900 123-45-67', role: 'client', password_hash: '' };

let app: FastifyInstance;
const tokenFor = (role: 'client' | 'employee', sub = 1) => app.jwt.sign({ sub, role });
const bearer = (role: 'client' | 'employee' = 'client') => ({ authorization: `Bearer ${tokenFor(role)}` });

beforeAll(async () => {
  anna.password_hash = await hashPassword('printdesk-demo');
  app = await buildApp({ logger: false });
  await app.ready();
});
afterAll(() => app.close());
beforeEach(() => {
  query.mockReset();
  query.mockResolvedValue({ rows: [] });
});

describe('служебные адреса', () => {
  it('GET /api/health отвечает без базы и токена', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('неизвестный адрес даёт 404', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/nope' })).statusCode).toBe(404);
  });
});

describe('Swagger', () => {
  it('описывает все методы API и схему авторизации', async () => {
    const spec = (await app.inject({ method: 'GET', url: '/docs/json' })).json();
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.components.securitySchemes.bearerAuth).toMatchObject({ type: 'http', scheme: 'bearer' });
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/api/auth/register', '/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password',
        '/api/me/', '/api/me/password', '/api/materials', '/api/pricing', '/api/models', '/api/estimates',
        '/api/orders/', '/api/orders/{id}', '/api/orders/{id}/file', '/api/admin/orders', '/api/admin/orders/{id}/status',
      ]),
    );
    expect(spec.paths).not.toHaveProperty('/api/health');
  });

  it('выносит общие схемы в components под своими именами', async () => {
    const spec = (await app.inject({ method: 'GET', url: '/docs/json' })).json();
    expect(Object.keys(spec.components.schemas)).toEqual(expect.arrayContaining(['User', 'Order', 'Estimate', 'Material', 'Error']));
    expect(spec.paths['/api/orders/{id}'].get.security).toEqual([{ bearerAuth: [] }]);
    expect(spec.paths['/api/materials'].get.security).toBeUndefined();
  });

  it('отдаёт страницу Swagger UI', async () => {
    const response = await app.inject({ method: 'GET', url: '/docs/' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
  });
});

describe('доступ', () => {
  it.each([
    ['GET', '/api/orders'],
    ['GET', '/api/orders/1042'],
    ['GET', '/api/me'],
    ['POST', '/api/estimates'],
    ['POST', '/api/models'],
    ['GET', '/api/admin/orders'],
  ])('%s %s без токена → 401', async (method, url) => {
    const response = await app.inject({ method: method as 'GET', url });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, error: 'Unauthorized', message: 'Требуется вход' });
    expect(query).not.toHaveBeenCalled();
  });

  it('поддельный токен → 401', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/orders', headers: { authorization: 'Bearer not.a.token' } });
    expect(response.statusCode).toBe(401);
  });

  it('клиента не пускает в методы сотрудников', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/admin/orders', headers: bearer('client') });
    expect(response.statusCode).toBe(403);
    expect(response.json().message).toBe('Недостаточно прав');
    expect(query).not.toHaveBeenCalled();
  });

  it('сотрудника пускает', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/admin/orders', headers: bearer('employee') });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  it('каталог открыт без токена', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/materials' })).statusCode).toBe(200);
  });
});

describe('POST /api/auth/login', () => {
  const login = (payload: object) => app.inject({ method: 'POST', url: '/api/auth/login', payload });

  it('выдаёт токен и профиль без хеша пароля', async () => {
    query.mockResolvedValueOnce({ rows: [anna] });
    const response = await login({ email: 'anna@example.com', password: 'printdesk-demo' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.user).toEqual({ id: 1, name: 'Анна К.', email: 'anna@example.com', phone: '+7 900 123-45-67', role: 'client' });
    expect(JSON.stringify(body)).not.toContain('scrypt');
    expect(app.jwt.verify<{ sub: number; role: string }>(body.token)).toMatchObject({ sub: 1, role: 'client' });
  });

  it('одинаково отвечает на неверный пароль и неизвестную почту', async () => {
    query.mockResolvedValueOnce({ rows: [anna] });
    const wrongPassword = await login({ email: 'anna@example.com', password: 'wrong' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: 'printdesk-demo' });
    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual(unknownEmail.json());
  });

  it('отклоняет запрос без пароля или с некорректной почтой до обращения к базе', async () => {
    expect((await login({ email: 'anna@example.com' })).statusCode).toBe(400);
    expect((await login({ email: 'не почта', password: 'x' })).statusCode).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/register', () => {
  const register = (payload: object) => app.inject({ method: 'POST', url: '/api/auth/register', payload });
  const valid = { name: ' Тест ', email: ' New@Example.com', phone: '+7', password: 'password-1' };

  it('сохраняет почту в нижнем регистре, имя без пробелов по краям и хеш вместо пароля', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...anna, id: 7, name: 'Тест', email: 'new@example.com' }] });
    const response = await register({ ...valid, email: 'New@Example.com' });
    expect(response.statusCode).toBe(201);
    const [, values] = query.mock.calls[0];
    expect(values.slice(0, 3)).toEqual(['Тест', 'new@example.com', '+7']);
    expect(values[3]).toMatch(/^scrypt\$/);
    expect(values).not.toContain('password-1');
  });

  it('пароль короче 8 символов → 400', async () => {
    expect((await register({ ...valid, email: 'a@example.com', password: 'short' })).statusCode).toBe(400);
  });

  it('занятая почта → 409', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' }));
    const response = await register({ ...valid, email: 'anna@example.com' });
    expect(response.statusCode).toBe(409);
    expect(response.json().message).toBe('Аккаунт с такой почтой уже есть');
  });
});

describe('восстановление пароля', () => {
  const forgot = (email: string) => app.inject({ method: 'POST', url: '/api/auth/forgot-password', payload: { email } });

  it('для неизвестной почты отвечает так же, но токен не создаёт', async () => {
    const response = await forgot('nobody@example.com');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ message: 'Если аккаунт существует, ссылка для смены пароля отправлена' });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('в базе хранит только хеш токена', async () => {
    query.mockResolvedValueOnce({ rows: [anna] });
    const { demoResetToken } = (await forgot('anna@example.com')).json();
    expect(demoResetToken).toMatch(/^[0-9a-f]{64}$/);
    const [, values] = query.mock.calls[1];
    expect(values[0]).not.toBe(demoResetToken);
    expect(values[1]).toBe(1);
  });

  it('недействительный токен → 400', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/auth/reset-password', payload: { token: 'bad', password: 'password-9' } });
    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe('Ссылка недействительна или устарела');
  });
});

describe('заказы и расчёт', () => {
  const model = '0b0e7b1c-6f0a-4c59-9d52-3f6f3f3c1a11';

  it('GET /api/orders запрашивает заказы только текущего пользователя', async () => {
    await app.inject({ method: 'GET', url: '/api/orders', headers: { authorization: `Bearer ${tokenFor('client', 42)}` } });
    const [sql, values] = query.mock.calls[0];
    expect(sql).toContain('o.user_id = $1');
    expect(values).toEqual([42]);
  });

  it('чужой или несуществующий заказ → 404', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/orders/1042', headers: bearer() });
    expect(response.statusCode).toBe(404);
    expect(response.json().message).toBe('Заказ не найден');
  });

  it('нечисловой номер заказа → 400', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/orders/abc', headers: bearer() })).statusCode).toBe(400);
  });

  it.each([
    ['заполнение больше 100', { infill: 120 }],
    ['нулевое количество', { quantity: 0 }],
    ['дробное количество', { quantity: 1.5 }],
    ['modelId не UUID', { modelId: '123' }],
  ])('POST /api/estimates: %s → 400', async (_name, overrides) => {
    const payload = { modelId: model, material: 'PLA', layer: 0.2, infill: 20, quantity: 1, ...overrides };
    const response = await app.inject({ method: 'POST', url: '/api/estimates', headers: bearer(), payload });
    expect(response.statusCode).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('POST /api/estimates с чужой моделью → 404', async () => {
    const payload = { modelId: model, material: 'PLA', layer: 0.2, infill: 20, quantity: 1 };
    const response = await app.inject({ method: 'POST', url: '/api/estimates', headers: bearer(), payload });
    expect(response.statusCode).toBe(404);
    expect(query.mock.calls[0][1]).toEqual([model, 1]);
  });

  it('PATCH статуса принимает только известные статусы', async () => {
    const response = await app.inject({ method: 'PATCH', url: '/api/admin/orders/1042/status', headers: bearer('employee'), payload: { status: 'cancelled' } });
    expect(response.statusCode).toBe(400);
  });
});

describe('ошибки', () => {
  it('сбой базы не раскрывает детали клиенту', async () => {
    query.mockRejectedValueOnce(new Error('connection refused to 10.0.0.5:5432'));
    const response = await app.inject({ method: 'GET', url: '/api/materials' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ statusCode: 500, error: 'Internal Server Error', message: 'Внутренняя ошибка сервера' });
  });
});
