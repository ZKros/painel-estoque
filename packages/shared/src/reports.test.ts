import { describe, expect, it } from 'vitest';
import { computeDashboard } from './dashboard.js';
import { parseMoney, percentChange } from './format.js';
import { buildReport } from './reports.js';
import type { Order, Product } from './types.js';

const products: Product[] = [
  { id: 'p1', sku: 'A', name: 'Arroz', category: 'Mercearia', price: 3000, cost: 2000, stock: 1, minStock: 5, active: true, createdAt: '' },
  { id: 'p2', sku: 'B', name: 'Feijão', category: 'Mercearia', price: 1000, cost: 600, stock: 50, minStock: 5, active: true, createdAt: '' },
  { id: 'p3', sku: 'C', name: 'Antigo', category: 'Mercearia', price: 1000, cost: 600, stock: 0, minStock: 5, active: false, createdAt: '' },
];

const order = (over: Partial<Order>): Order => ({
  id: 'o',
  number: 1,
  customerId: 'c1',
  customerName: 'Maria',
  status: 'confirmed',
  items: [{ productId: 'p1', productName: 'Arroz', sku: 'A', quantity: 2, unitPrice: 3000 }],
  discount: 0,
  total: 6000,
  notes: '',
  createdAt: '2026-12-10T12:00:00.000Z',
  updatedAt: '2026-12-10T12:00:00.000Z',
  ...over,
});

const orders = [
  order({ id: 'o1', number: 1 }),
  order({ id: 'o2', number: 2, status: 'pending' }),
  order({ id: 'o3', number: 3, status: 'canceled' }),
  order({ id: 'o4', number: 4, createdAt: '2026-11-15T12:00:00.000Z', total: 3000 }),
];

describe('buildReport', () => {
  it('vendas consideram só pedidos que viraram venda, dentro do período', () => {
    const r = buildReport({ type: 'sales', from: '2026-12-01', to: '2026-12-31' }, orders, products);
    expect(r.rows.map((row) => row.number)).toEqual(['#1']);
    expect(r.totals?.total).toBe(6000);
  });

  it('vendas por produto somam quantidade e faturamento', () => {
    const r = buildReport({ type: 'salesByProduct' }, orders, products);
    expect(r.rows).toEqual([{ sku: 'A', name: 'Arroz', quantity: 4, revenue: 12000 }]);
  });

  it('estoque baixo ignora produtos inativos', () => {
    const r = buildReport({ type: 'lowStock' }, orders, products);
    expect(r.rows.map((row) => row.sku)).toEqual(['A']);
  });
});

describe('computeDashboard', () => {
  it('separa o mês atual do anterior e ignora pendentes e cancelados', () => {
    const d = computeDashboard(orders, products, new Date('2026-12-19T15:00:00.000Z'));
    expect(d.revenueMonth).toBe(6000);
    expect(d.ordersMonth).toBe(1);
    expect(d.revenuePrevMonth).toBe(3000);
    expect(d.lowStockCount).toBe(1);
    expect(d.salesByDay).toHaveLength(30);
  });
});

describe('format', () => {
  it('converte valores digitados em centavos', () => {
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('R$ 10')).toBe(1000);
    expect(parseMoney('19.9')).toBe(1990);
    expect(parseMoney('abc')).toBeNaN();
  });

  it('calcula variação percentual', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(10, 0)).toBeNull();
  });
});
