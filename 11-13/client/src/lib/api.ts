import type { Estimate, Material, Model, Order, Pricing, PrintParams, User } from './types';

const TOKEN_KEY = 'printdesk:token';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

let token = readToken();
let onSessionExpired: (() => void) | null = null;

export const hasToken = () => token !== null;

export function setToken(next: string | null) {
  token = next;
  try {
    if (next) localStorage.setItem(TOKEN_KEY, next);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // без хранилища сессия живёт до перезагрузки страницы
  }
}

/** Вызывается, когда сервер перестал принимать токен */
export function handleSessionExpired(listener: (() => void) | null) {
  onSessionExpired = listener;
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const sentToken = token;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method: options.method ?? 'GET', headers, body });
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверьте соединение и попробуйте ещё раз.');
  }

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    if (response.status === 401 && sentToken && !path.startsWith('/auth/')) {
      setToken(null);
      onSessionExpired?.();
    }
    throw new ApiError(response.status, data?.message ?? 'Сервер вернул ошибку. Попробуйте ещё раз.');
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

interface AuthResult {
  token: string;
  user: User;
}

export const api = {
  login: (email: string, password: string) => request<AuthResult>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (data: { name: string; email: string; phone: string; password: string }) =>
    request<AuthResult>('/auth/register', { method: 'POST', body: data }),
  forgotPassword: (email: string) =>
    request<{ message: string; demoResetToken?: string }>('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (resetToken: string, password: string) =>
    request<void>('/auth/reset-password', { method: 'POST', body: { token: resetToken, password } }),

  me: () => request<User>('/me'),
  updateProfile: (data: { name: string; email: string; phone: string }) => request<User>('/me', { method: 'PATCH', body: data }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/me/password', { method: 'POST', body: { currentPassword, newPassword } }),

  materials: () => request<Material[]>('/materials'),
  pricing: () => request<Pricing>('/pricing'),

  uploadModel: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<Model>('/models', { method: 'POST', body: form });
  },
  estimate: (params: PrintParams) => request<Estimate>('/estimates', { method: 'POST', body: params }),

  orders: () => request<Order[]>('/orders'),
  order: (id: number) => request<Order>(`/orders/${id}`),
  createOrder: (data: PrintParams & { color: string; comment: string }) => request<Order>('/orders', { method: 'POST', body: data }),
};
