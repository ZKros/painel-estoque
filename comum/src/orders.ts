import type { Cents, Order, OrderItem, OrderStatus, Product } from './types.js';
import { MAX_ORDER_TOTAL } from './schemas.js';

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessRuleError';
  }
}

/** Transições de status permitidas. Qualquer outra é recusada. */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'canceled'],
  confirmed: ['shipped', 'canceled'],
  shipped: ['delivered'],
  delivered: [],
  canceled: [],
};

/** Status em que o estoque dos itens já foi baixado. */
export const STOCK_COMMITTED_STATUSES: readonly OrderStatus[] = ['confirmed', 'shipped', 'delivered'];

/** Status que contam como venda nos indicadores e relatórios. */
export const REVENUE_STATUSES: readonly OrderStatus[] = STOCK_COMMITTED_STATUSES;

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function subtotal(items: readonly Pick<OrderItem, 'quantity' | 'unitPrice'>[]): Cents {
  return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

export function orderTotal(items: readonly Pick<OrderItem, 'quantity' | 'unitPrice'>[], discount: Cents): Cents {
  const sub = subtotal(items);
  if (sub > MAX_ORDER_TOTAL) {
    throw new BusinessRuleError('O valor total do pedido é alto demais');
  }
  if (discount > sub) {
    throw new BusinessRuleError('O desconto não pode ser maior que o subtotal do pedido');
  }
  return sub - discount;
}

/**
 * Monta os itens do pedido a partir dos produtos, congelando nome, SKU e preço.
 * Itens repetidos do mesmo produto são somados.
 */
export function buildOrderItems(
  requested: readonly { productId: string; quantity: number }[],
  products: ReadonlyMap<string, Product>,
): OrderItem[] {
  const merged = new Map<string, number>();
  for (const { productId, quantity } of requested) {
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }

  return [...merged].map(([productId, quantity]) => {
    const product = products.get(productId);
    if (!product) throw new BusinessRuleError('Produto não encontrado');
    if (!product.active) throw new BusinessRuleError(`O produto "${product.name}" está inativo`);
    return {
      productId,
      productName: product.name,
      sku: product.sku,
      quantity,
      unitPrice: product.price,
    };
  });
}

/**
 * Calcula a variação de estoque por produto ao mudar o status de um pedido.
 * Confirmar baixa o estoque; cancelar um pedido já confirmado devolve.
 * Lança erro se a transição não for permitida ou se faltar estoque.
 */
export function stockChangesForTransition(
  order: Pick<Order, 'status' | 'items'>,
  next: OrderStatus,
  products: ReadonlyMap<string, Pick<Product, 'name' | 'stock'>>,
): Map<string, number> {
  if (!canTransition(order.status, next)) {
    throw new BusinessRuleError(`Não é possível mudar o pedido de "${STATUS_LABELS[order.status]}" para "${STATUS_LABELS[next]}"`);
  }

  const wasCommitted = STOCK_COMMITTED_STATUSES.includes(order.status);
  const willCommit = STOCK_COMMITTED_STATUSES.includes(next);
  const changes = new Map<string, number>();

  if (!wasCommitted && willCommit) {
    for (const item of order.items) {
      const product = products.get(item.productId);
      if (!product) throw new BusinessRuleError(`Produto ${item.sku} não encontrado`);
      if (product.stock < item.quantity) {
        throw new BusinessRuleError(
          `Estoque insuficiente para "${product.name}": disponível ${product.stock}, pedido ${item.quantity}`,
        );
      }
      changes.set(item.productId, -item.quantity);
    }
  } else if (wasCommitted && !willCommit) {
    for (const item of order.items) changes.set(item.productId, item.quantity);
  }

  return changes;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  shipped: 'Enviado',
  delivered: 'Entregue',
  canceled: 'Cancelado',
};
