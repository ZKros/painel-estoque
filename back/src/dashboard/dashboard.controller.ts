import { Controller, Get, Injectable } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { computeDashboard, type DashboardData } from '@painel/shared';
import { ORDER_INCLUDE, toOrder, toProduct } from '../common/mappers.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Busca só a janela necessária (início do mês anterior ou últimos 30 dias, o que vier antes)
   * e reaproveita o cálculo do pacote compartilhado, o mesmo usado no modo demonstração.
   */
  async get(now = new Date()): Promise<DashboardData> {
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    const since = prevMonthStart < last30 ? prevMonthStart : last30;

    const [orders, products] = await Promise.all([
      this.prisma.order.findMany({ where: { createdAt: { gte: since } }, include: ORDER_INCLUDE }),
      this.prisma.product.findMany(),
    ]);
    return computeDashboard(orders.map(toOrder), products.map(toProduct), now);
  }
}

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  get() {
    return this.dashboard.get();
  }
}
