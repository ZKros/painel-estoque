import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Paginated, Product, ProductInput } from '@painel/shared';
import { toProduct } from '../common/mappers.js';
import { parsePagination } from '../common/query.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: Record<string, string | undefined>): Promise<Paginated<Product>> {
    const { page, pageSize, skip, take } = parsePagination(query);
    const search = query.search?.trim();

    const where: Prisma.ProductWhereInput = {
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { sku: { contains: search, mode: 'insensitive' } },
          { category: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(query.category && { category: query.category }),
    };

    // "Estoque baixo" compara duas colunas (stock <= minStock), o que o filtro do Prisma
    // não expressa diretamente; os ids vêm de uma consulta SQL parametrizada.
    if (query.lowStock === 'true') {
      const rows = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Product" WHERE active = true AND stock <= "minStock"`;
      where.id = { in: rows.map((r) => r.id) };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, orderBy: { name: 'asc' }, skip, take }),
      this.prisma.product.count({ where }),
    ]);
    return { data: data.map(toProduct), total, page, pageSize };
  }

  async all(): Promise<Product[]> {
    const products = await this.prisma.product.findMany({ orderBy: { name: 'asc' } });
    return products.map(toProduct);
  }

  async categories(): Promise<string[]> {
    const rows = await this.prisma.product.findMany({ distinct: ['category'], select: { category: true }, orderBy: { category: 'asc' } });
    return rows.map((r) => r.category);
  }

  async create(input: ProductInput): Promise<Product> {
    try {
      return toProduct(await this.prisma.product.create({ data: input }));
    } catch (err) {
      throw this.translate(err, input.sku);
    }
  }

  async update(id: string, input: ProductInput): Promise<Product> {
    try {
      return toProduct(await this.prisma.product.update({ where: { id }, data: input }));
    } catch (err) {
      throw this.translate(err, input.sku);
    }
  }

  async remove(id: string): Promise<void> {
    const used = await this.prisma.orderItem.count({ where: { productId: id } });
    if (used > 0) throw new ConflictException('Este produto já tem pedidos. Desative-o em vez de excluir.');
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (err) {
      throw this.translate(err);
    }
  }

  private translate(err: unknown, sku?: string) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') return new ConflictException(`Já existe um produto com o SKU ${sku}`);
      if (err.code === 'P2025') return new NotFoundException('Produto não encontrado');
    }
    return err;
  }
}
