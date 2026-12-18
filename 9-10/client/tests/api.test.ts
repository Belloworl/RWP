import { beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN_KEY = 'printdesk:token';

const respond = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn<typeof fetch>();

// Токен читается из localStorage при загрузке модуля, поэтому модуль импортируется заново в каждом тесте
const load = () => import('../src/lib/api');

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url, init: init as RequestInit & { headers: Record<string, string> } };
};

describe('токен', () => {
  it('подхватывает сохранённый токен и отправляет его в заголовке', async () => {
    localStorage.setItem(TOKEN_KEY, 'saved-token');
    const { api, hasToken } = await load();
    fetchMock.mockResolvedValue(respond(200, []));

    expect(hasToken()).toBe(true);
    await api.orders();
    expect(lastCall().url).toBe('/api/orders');
    expect(lastCall().init.headers.Authorization).toBe('Bearer saved-token');
  });

  it('без токена заголовок Authorization не отправляется', async () => {
    const { api, hasToken } = await load();
    fetchMock.mockResolvedValue(respond(200, []));

    expect(hasToken()).toBe(false);
    await api.materials();
    expect(lastCall().init.headers).not.toHaveProperty('Authorization');
  });

  it('setToken сохраняет и удаляет токен', async () => {
    const { setToken, hasToken } = await load();
    setToken('abc');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc');
    setToken(null);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(hasToken()).toBe(false);
  });
});

describe('запросы', () => {
  it('отправляет JSON методом POST', async () => {
    const { api } = await load();
    fetchMock.mockResolvedValue(respond(200, { token: 't', user: {} }));

    await api.login('anna@example.com', 'secret');
    const { url, init } = lastCall();
    expect(url).toBe('/api/auth/login');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'anna@example.com', password: 'secret' });
  });

  it('файл модели отправляет как multipart, не выставляя Content-Type вручную', async () => {
    const { api } = await load();
    fetchMock.mockResolvedValue(respond(201, { id: 'm' }));
    const file = new File(['solid'], 'куб.stl');

    await api.uploadModel(file);
    const { url, init } = lastCall();
    expect(url).toBe('/api/models');
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);
    expect(((init.body as FormData).get('file') as File).name).toBe('куб.stl');
    expect(init.headers).not.toHaveProperty('Content-Type');
  });

  it('ответ 204 возвращает undefined', async () => {
    const { api } = await load();
    fetchMock.mockResolvedValue(respond(204));
    await expect(api.changePassword('old', 'new-password')).resolves.toBeUndefined();
  });

  it('подставляет номер заказа в адрес', async () => {
    const { api } = await load();
    fetchMock.mockResolvedValue(respond(200, {}));
    await api.order(1042);
    expect(lastCall().url).toBe('/api/orders/1042');
  });
});

describe('ошибки', () => {
  it('пробрасывает сообщение и код сервера', async () => {
    const { api, ApiError } = await load();
    fetchMock.mockResolvedValue(respond(409, { message: 'Аккаунт с такой почтой уже есть' }));

    const error = await api.register({ name: 'А', email: 'a@example.com', phone: '', password: 'password-1' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: 'Аккаунт с такой почтой уже есть' });
  });

  it('даёт понятное сообщение, если ответ не JSON', async () => {
    const { api } = await load();
    fetchMock.mockResolvedValue(new Response('<html>502 Bad Gateway</html>', { status: 502 }));
    await expect(api.orders()).rejects.toMatchObject({ status: 502, message: 'Сервер вернул ошибку. Попробуйте ещё раз.' });
  });

  it('сбой сети превращает в ApiError с кодом 0', async () => {
    const { api } = await load();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.orders()).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Нет связи с сервером') });
  });
});

describe('истёкшая сессия', () => {
  it('401 на защищённом запросе сбрасывает токен и сообщает подписчику', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired');
    const { api, handleSessionExpired, hasToken } = await load();
    const onExpired = vi.fn();
    handleSessionExpired(onExpired);
    fetchMock.mockResolvedValue(respond(401, { message: 'Требуется вход' }));

    await expect(api.orders()).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(hasToken()).toBe(false);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('401 при входе — это неверный пароль, сессию не трогает', async () => {
    localStorage.setItem(TOKEN_KEY, 'still-valid');
    const { api, handleSessionExpired, hasToken } = await load();
    const onExpired = vi.fn();
    handleSessionExpired(onExpired);
    fetchMock.mockResolvedValue(respond(401, { message: 'Неверная почта или пароль' }));

    await expect(api.login('anna@example.com', 'wrong')).rejects.toMatchObject({ message: 'Неверная почта или пароль' });
    expect(onExpired).not.toHaveBeenCalled();
    expect(hasToken()).toBe(true);
  });

  it('401 без токена подписчика не вызывает', async () => {
    const { api, handleSessionExpired } = await load();
    const onExpired = vi.fn();
    handleSessionExpired(onExpired);
    fetchMock.mockResolvedValue(respond(401, { message: 'Требуется вход' }));

    await expect(api.orders()).rejects.toMatchObject({ status: 401 });
    expect(onExpired).not.toHaveBeenCalled();
  });
});
