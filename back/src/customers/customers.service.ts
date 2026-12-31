import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Customer, CustomerInput, Paginated } from '@painel/shared';
import { toCustomer } from '../common/mappers.js';
import { parsePagination } from '../common/query.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: Record<string, string | undefined>): Promise<Paginated<Customer>> {
    const { page, pageSize, skip, take } = parsePagination(query);
    const search = query.search?.trim();
    const where: Prisma.CustomerWhereInput = search
      ? {
          OR: ['name', 'email', 'document', 'city'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })),
        }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({ where, orderBy: { name: 'asc' }, skip, take }),
      this.prisma.customer.count({ where }),
    ]);
    return { data: data.map(toCustomer), total, page, pageSize };
  }

  async all(): Promise<Customer[]> {
    return (await this.prisma.customer.findMany({ orderBy: { name: 'asc' } })).map(toCustomer);
  }

  async create(input: CustomerInput): Promise<Customer> {
    return toCustomer(await this.prisma.customer.create({ data: input }));
  }

  async update(id: string, input: CustomerInput): Promise<Customer> {
    try {
      return toCustomer(await this.prisma.customer.update({ where: { id }, data: input }));
    } catch (err) {
      throw this.translate(err);
    }
  }

  async remove(id: string): Promise<void> {
    const orders = await this.prisma.order.count({ where: { customerId: id } });
    if (orders > 0) throw new ConflictException('Este cliente tem pedidos e não pode ser excluído.');
    try {
      await this.prisma.customer.delete({ where: { id } });
    } catch (err) {
      throw this.translate(err);
    }
  }

  private translate(err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      return new NotFoundException('Cliente não encontrado');
    }
    return err;
  }
}
