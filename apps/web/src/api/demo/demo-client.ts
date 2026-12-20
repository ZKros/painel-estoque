import {
  BusinessRuleError,
  generateSeed,
  type DemoData,
  buildOrderItems,
  buildReport,
  computeDashboard,
  customerInputSchema,
  loginSchema,
  orderInputSchema,
  orderTotal,
  productInputSchema,
  stockChangesForTransition,
  type Customer,
  type ListParams,
  type Order,
  type Paginated,
  type Product,
  type User,
} from '@painel/shared';
import type { ZodType } from 'zod';
import { ApiError, type ApiClient } from '../client';
import { tokenStorage } from '../token';


const STORAGE_KEY = 'painel.demo.v1';
const MAX_AGE_MS = 7 * 86_400_000;
const DEMO_USER: User = { id: 'usr_demo', name: 'Administrador', email: 'admin@demo.com' };
export const DEMO_CREDENTIALS = { email: 'admin@demo.com', password: 'demo123' };

let data: DemoData = load();

function load(): DemoData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoData;
      // Depois de uma semana os dados são gerados de novo, para o dashboard não ficar com datas velhas.
      const age = Date.now() - new Date(parsed.generatedAt).getTime();
      if (age < MAX_AGE_MS) return parsed;
    }
  } catch {
    /* dados corrompidos: gera de novo */
  }
  const fresh = generateSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  data = load();
}

/** Simula a latência de rede para os estados de carregamento aparecerem como no uso real. */
async function respond<T>(fn: () => T): Promise<T> {
  await new Promise((r) => setTimeout(r, 150 + Math.random() * 200));
  if (!tokenStorage.get()) throw new ApiError('Sessão expirada. Entre novamente.', 401);
  try {
    return structuredClone(fn());
  } catch (err) {
    if (err instanceof BusinessRuleError) throw new ApiError(err.message, 422);
    throw err;
  }
}

function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(result.error.issues.map((i) => i.message).join('; '), 400);
  return result.data;
}

function paginate<T>(items: T[], { page = 1, pageSize = 10 }: ListParams): Paginated<T> {
  const start = (page - 1) * pageSize;
  return { data: items.slice(start, start + pageSize), total: items.length, page, pageSize };
}

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const matches = (search: string | undefined, ...fields: string[]) =>
  !search || fields.some((f) => normalize(f).includes(normalize(search)));

const id = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function findOr404<T extends { id: string }>(list: T[], itemId: string, what: string): T {
  const item = list.find((x) => x.id === itemId);
  if (!item) throw new ApiError(`${what} não encontrado`, 404);
  return item;
}

export const demoClient: ApiClient = {
  auth: {
    async login(input) {
      await new Promise((r) => setTimeout(r, 300));
      const { email, password } = validate(loginSchema, input);
      if (email !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password) {
        throw new ApiError('E-mail ou senha incorretos', 401);
      }
      return { token: 'demo-token', user: DEMO_USER };
    },
    me: () => respond(() => DEMO_USER),
  },

  products: {
    list: (params = {}) =>
      respond(() => {
        const items = data.products
          .filter((p) => matches(params.search, p.name, p.sku, p.category))
          .filter((p) => !params.category || p.category === params.category)
          .filter((p) => !params.lowStock || (p.active && p.stock <= p.minStock))
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return paginate(items, params);
      }),
    all: () => respond(() => [...data.products].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))),
    categories: () => respond(() => [...new Set(data.products.map((p) => p.category))].sort()),
    create: (input) =>
      respond(() => {
        const valid = validate(productInputSchema, input);
        if (data.products.some((p) => p.sku.toLowerCase() === valid.sku.toLowerCase())) {
          throw new ApiError(`Já existe um produto com o SKU ${valid.sku}`, 409);
        }
        const product: Product = { id: id('prd'), ...valid, createdAt: new Date().toISOString() };
        data.products.push(product);
        save();
        return product;
      }),
    update: (productId, input) =>
      respond(() => {
        const valid = validate(productInputSchema, input);
        const product = findOr404(data.products, productId, 'Produto');
        if (data.products.some((p) => p.id !== productId && p.sku.toLowerCase() === valid.sku.toLowerCase())) {
          throw new ApiError(`Já existe um produto com o SKU ${valid.sku}`, 409);
        }
        Object.assign(product, valid);
        save();
        return product;
      }),
    remove: (productId) =>
      respond(() => {
        findOr404(data.products, productId, 'Produto');
        if (data.orders.some((o) => o.items.some((i) => i.productId === productId))) {
          throw new ApiError('Este produto já tem pedidos. Desative-o em vez de excluir.', 409);
        }
        data.products = data.products.filter((p) => p.id !== productId);
        save();
      }),
  },

  customers: {
    list: (params = {}) =>
      respond(() => {
        const items = data.customers
          .filter((c) => matches(params.search, c.name, c.email, c.document, c.city))
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return paginate(items, params);
      }),
    all: () => respond(() => [...data.customers].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))),
    create: (input) =>
      respond(() => {
        const valid = validate(customerInputSchema, input);
        const customer: Customer = { id: id('cli'), ...valid, createdAt: new Date().toISOString() };
        data.customers.push(customer);
        save();
        return customer;
      }),
    update: (customerId, input) =>
      respond(() => {
        const valid = validate(customerInputSchema, input);
        const customer = findOr404(data.customers, customerId, 'Cliente');
        Object.assign(customer, valid);
        for (const o of data.orders) if (o.customerId === customerId) o.customerName = valid.name;
        save();
        return customer;
      }),
    remove: (customerId) =>
      respond(() => {
        findOr404(data.customers, customerId, 'Cliente');
        if (data.orders.some((o) => o.customerId === customerId)) {
          throw new ApiError('Este cliente tem pedidos e não pode ser excluído.', 409);
        }
        data.customers = data.customers.filter((c) => c.id !== customerId);
        save();
      }),
  },

  orders: {
    list: (params = {}) =>
      respond(() => {
        const items = data.orders
          .filter((o) => matches(params.search, String(o.number), o.customerName))
          .filter((o) => !params.status || o.status === params.status)
          .filter((o) => !params.from || o.createdAt.slice(0, 10) >= params.from)
          .filter((o) => !params.to || o.createdAt.slice(0, 10) <= params.to)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        return paginate(items, params);
      }),
    get: (orderId) => respond(() => findOr404(data.orders, orderId, 'Pedido')),
    create: (input) =>
      respond(() => {
        const valid = validate(orderInputSchema, input);
        const customer = findOr404(data.customers, valid.customerId, 'Cliente');
        const items = buildOrderItems(valid.items, new Map(data.products.map((p) => [p.id, p])));
        const now = new Date().toISOString();
        const order: Order = {
          id: id('ped'),
          number: data.nextOrderNumber++,
          customerId: customer.id,
          customerName: customer.name,
          status: 'pending',
          items,
          discount: valid.discount,
          total: orderTotal(items, valid.discount),
          notes: valid.notes,
          createdAt: now,
          updatedAt: now,
        };
        data.orders.push(order);
        save();
        return order;
      }),
    updateStatus: (orderId, status) =>
      respond(() => {
        const order = findOr404(data.orders, orderId, 'Pedido');
        const byId = new Map(data.products.map((p) => [p.id, p]));
        const changes = stockChangesForTransition(order, status, byId);
        for (const [productId, delta] of changes) byId.get(productId)!.stock += delta;
        order.status = status;
        order.updatedAt = new Date().toISOString();
        save();
        return order;
      }),
  },

  dashboard: {
    get: () => respond(() => computeDashboard(data.orders, data.products)),
  },

  reports: {
    get: (params) => respond(() => buildReport(params, data.orders, data.products)),
  },
};
