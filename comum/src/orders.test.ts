import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  buildOrderItems,
  canTransition,
  orderTotal,
  stockChangesForTransition,
} from './orders.js';
import type { OrderItem, Product } from './types.js';

const product = (over: Partial<Product> = {}): Product => ({
  id: 'p1',
  sku: 'SKU-1',
  name: 'Café 500g',
  category: 'Mercearia',
  price: 2500,
  cost: 1500,
  stock: 10,
  minStock: 2,
  active: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const item = (over: Partial<OrderItem> = {}): OrderItem => ({
  productId: 'p1',
  productName: 'Café 500g',
  sku: 'SKU-1',
  quantity: 2,
  unitPrice: 2500,
  ...over,
});

describe('orderTotal', () => {
  it('soma os itens e aplica o desconto', () => {
    expect(orderTotal([item(), item({ quantity: 1, unitPrice: 1000 })], 500)).toBe(5500);
  });

  it('recusa desconto maior que o subtotal', () => {
    expect(() => orderTotal([item()], 6000)).toThrow(BusinessRuleError);
  });
});

describe('buildOrderItems', () => {
  const products = new Map([['p1', product()]]);

  it('congela nome, SKU e preço e junta itens repetidos', () => {
    const items = buildOrderItems(
      [
        { productId: 'p1', quantity: 1 },
        { productId: 'p1', quantity: 2 },
      ],
      products,
    );
    expect(items).toEqual([{ productId: 'p1', productName: 'Café 500g', sku: 'SKU-1', quantity: 3, unitPrice: 2500 }]);
  });

  it('recusa produto inativo ou inexistente', () => {
    expect(() => buildOrderItems([{ productId: 'p1', quantity: 1 }], new Map([['p1', product({ active: false })]]))).toThrow(
      /inativo/,
    );
    expect(() => buildOrderItems([{ productId: 'x', quantity: 1 }], products)).toThrow(/não encontrado/);
  });
});

describe('transições de status e estoque', () => {
  const stock = new Map([['p1', { name: 'Café 500g', stock: 10 }]]);

  it('segue o fluxo permitido', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true);
    expect(canTransition('delivered', 'canceled')).toBe(false);
    expect(canTransition('shipped', 'pending')).toBe(false);
  });

  it('confirmar baixa o estoque', () => {
    const changes = stockChangesForTransition({ status: 'pending', items: [item({ quantity: 3 })] }, 'confirmed', stock);
    expect(changes.get('p1')).toBe(-3);
  });

  it('cancelar um pedido confirmado devolve o estoque', () => {
    const changes = stockChangesForTransition({ status: 'confirmed', items: [item({ quantity: 3 })] }, 'canceled', stock);
    expect(changes.get('p1')).toBe(3);
  });

  it('cancelar um pedido pendente não mexe no estoque', () => {
    const changes = stockChangesForTransition({ status: 'pending', items: [item()] }, 'canceled', stock);
    expect(changes.size).toBe(0);
  });

  it('enviar não mexe no estoque de novo', () => {
    const changes = stockChangesForTransition({ status: 'confirmed', items: [item()] }, 'shipped', stock);
    expect(changes.size).toBe(0);
  });

  it('recusa confirmar sem estoque suficiente', () => {
    expect(() =>
      stockChangesForTransition({ status: 'pending', items: [item({ quantity: 11 })] }, 'confirmed', stock),
    ).toThrow(/Estoque insuficiente/);
  });

  it('recusa transição inválida', () => {
    expect(() => stockChangesForTransition({ status: 'delivered', items: [item()] }, 'canceled', stock)).toThrow(
      BusinessRuleError,
    );
  });
});
