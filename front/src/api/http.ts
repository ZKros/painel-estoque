import { ApiError, type ApiClient } from './client';
import { tokenStorage } from './token';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api';

function toQuery(params: object = {}): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStorage.get();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401) tokenStorage.clear();

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message.join('; ') : body?.message;
    throw new ApiError(message ?? `Erro ${res.status} ao acessar o servidor`, res.status);
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const get = <T>(path: string) => request<T>(path);
const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const httpClient: ApiClient = {
  auth: {
    login: (input) => send('POST', '/auth/login', input),
    me: () => get('/auth/me'),
  },
  products: {
    list: (params) => get(`/products${toQuery(params)}`),
    all: () => get('/products/all'),
    categories: () => get('/products/categories'),
    create: (input) => send('POST', '/products', input),
    update: (id, input) => send('PUT', `/products/${id}`, input),
    remove: (id) => send('DELETE', `/products/${id}`),
  },
  customers: {
    list: (params) => get(`/customers${toQuery(params)}`),
    all: () => get('/customers/all'),
    create: (input) => send('POST', '/customers', input),
    update: (id, input) => send('PUT', `/customers/${id}`, input),
    remove: (id) => send('DELETE', `/customers/${id}`),
  },
  orders: {
    list: (params) => get(`/orders${toQuery(params)}`),
    get: (id) => get(`/orders/${id}`),
    create: (input) => send('POST', '/orders', input),
    updateStatus: (id, status) => send('PATCH', `/orders/${id}/status`, { status }),
  },
  dashboard: {
    get: () => get('/dashboard'),
  },
  reports: {
    get: (params) => get(`/reports${toQuery(params)}`),
  },
};
