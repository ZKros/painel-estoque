import type { Customer, Order, Product } from '@painel/shared';
import type {
  Customer as DbCustomer,
  Order as DbOrder,
  OrderItem as DbOrderItem,
  Product as DbProduct,
} from '../generated/prisma/client.js';

/** Converte os modelos do banco para os tipos do contrato compartilhado com o frontend. */
export const toProduct = (p: DbProduct): Product => ({ ...p, createdAt: p.createdAt.toISOString() });

export const toCustomer = (c: DbCustomer): Customer => ({ ...c, createdAt: c.createdAt.toISOString() });

export type DbOrderFull = DbOrder & { items: DbOrderItem[]; customer: Pick<DbCustomer, 'name'> };

export const ORDER_INCLUDE = {
  items: { orderBy: { productName: 'asc' } },
  customer: { select: { name: true } },
} as const;

export const toOrder = (o: DbOrderFull): Order => ({
  id: o.id,
  number: o.number,
  customerId: o.customerId,
  customerName: o.customer.name,
  status: o.status,
  items: o.items.map((i) => ({
    productId: i.productId,
    productName: i.productName,
    sku: i.sku,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
  })),
  discount: o.discount,
  total: o.total,
  notes: o.notes,
  createdAt: o.createdAt.toISOString(),
  updatedAt: o.updatedAt.toISOString(),
});
