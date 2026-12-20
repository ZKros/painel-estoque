import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BusinessRuleError,
  buildOrderItems,
  orderTotal,
  stockChangesForTransition,
  type Order,
  type OrderInput,
  type OrderStatus,
  type Paginated,
} from '@painel/shared';
import { ORDER_INCLUDE, toOrder, toProduct } from '../common/mappers.js';
import { parseDayRange, parsePagination } from '../common/query.js';
import type { Prisma } from '../generated/prisma/client.js';
import { OrderStatus as DbOrderStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

const isStatus = (s?: string): s is OrderStatus => !!s && s in DbOrderStatus;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: Record<string, string | undefined>): Promise<Paginated<Order>> {
    const { page, pageSize, skip, take } = parsePagination(query);
    const search = query.search?.trim();
    const number = search && /^\d+$/.test(search) ? Number(search) : undefined;
    const createdAt = parseDayRange(query.from, query.to);

    const where: Prisma.OrderWhereInput = {
      ...(search && {
        OR: [...(number ? [{ number }] : []), { customer: { name: { contains: search, mode: 'insensitive' as const } } }],
      }),
      ...(isStatus(query.status) && { status: query.status }),
      ...((createdAt.gte || createdAt.lte) && { createdAt }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.order.count({ where }),
    ]);
    return { data: data.map(toOrder), total, page, pageSize };
  }

  async get(id: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return toOrder(order);
  }

  async create(input: OrderInput): Promise<Order> {
    const customer = await this.prisma.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) throw new NotFoundException('Cliente não encontrado');

    const products = await this.prisma.product.findMany({ where: { id: { in: input.items.map((i) => i.productId) } } });
    // As regras (preço congelado, produto ativo, desconto válido) vêm do pacote compartilhado.
    const items = buildOrderItems(input.items, new Map(products.map((p) => [p.id, toProduct(p)])));
    const total = orderTotal(items, input.discount);

    const order = await this.prisma.order.create({
      data: {
        customerId: customer.id,
        discount: input.discount,
        total,
        notes: input.notes,
        items: { create: items },
      },
      include: ORDER_INCLUDE,
    });
    return toOrder(order);
  }

  /**
   * Muda o status e ajusta o estoque numa única transação.
   * - A baixa de estoque é condicional (stock >= quantidade), então dois pedidos
   *   confirmados ao mesmo tempo nunca deixam o estoque negativo.
   * - O pedido só é atualizado se ainda estiver no status lido (controle otimista),
   *   evitando aplicar a mesma transição duas vezes.
   */
  async updateStatus(id: string, next: OrderStatus): Promise<Order> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
      if (!order) throw new NotFoundException('Pedido não encontrado');

      const products = await tx.product.findMany({ where: { id: { in: order.items.map((i) => i.productId) } } });
      const changes = stockChangesForTransition(toOrder(order), next, new Map(products.map((p) => [p.id, p])));

      for (const [productId, delta] of changes) {
        const updated = await tx.product.updateMany({
          where: { id: productId, ...(delta < 0 && { stock: { gte: -delta } }) },
          data: { stock: { increment: delta } },
        });
        if (updated.count !== 1) {
          const name = products.find((p) => p.id === productId)?.name ?? productId;
          throw new BusinessRuleError(`Estoque insuficiente para "${name}"`);
        }
      }

      const result = await tx.order.updateMany({ where: { id, status: order.status }, data: { status: next } });
      if (result.count !== 1) throw new ConflictException('O pedido foi alterado por outra pessoa. Recarregue a página.');

      return toOrder(await tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE }));
    });
  }
}
