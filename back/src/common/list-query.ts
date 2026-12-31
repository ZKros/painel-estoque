import { ORDER_STATUSES } from '@painel/shared';
import { z } from 'zod';

// Parâmetros de busca chegam como texto. `z.string()` também recusa arrays (`?search=a&search=b`)
// e objetos, que de outra forma chegariam ao Prisma com um tipo inesperado.
const text = (max: number) => z.string().trim().max(max).optional();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use AAAA-MM-DD').optional();

const pagination = {
  page: z.string().regex(/^\d{1,6}$/).optional(),
  pageSize: z.string().regex(/^\d{1,3}$/).optional(),
};

export const productListQuery = z.object({
  ...pagination,
  search: text(100),
  category: text(60),
  lowStock: z.enum(['true', 'false']).optional(),
});

export const customerListQuery = z.object({ ...pagination, search: text(100) });

export const orderListQuery = z.object({
  ...pagination,
  search: text(100),
  status: z.enum(ORDER_STATUSES).optional(),
  from: day,
  to: day,
});

export type ListQuery = Record<string, string | undefined>;
