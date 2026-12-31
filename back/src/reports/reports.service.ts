import { Injectable } from '@nestjs/common';
import { REPORT_META, buildReport, type Report, type ReportType } from '@painel/shared';
import { ORDER_INCLUDE, toOrder, toProduct } from '../common/mappers.js';
import { parseDayRange } from '../common/query.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(type: ReportType, from?: string, to?: string): Promise<Report> {
    const usesPeriod = REPORT_META[type].usesPeriod;
    const createdAt = parseDayRange(from, to);

    const [orders, products] = await Promise.all([
      usesPeriod
        ? this.prisma.order.findMany({
            where: { status: { in: ['confirmed', 'shipped', 'delivered'] }, createdAt },
            include: ORDER_INCLUDE,
          })
        : Promise.resolve([]),
      usesPeriod ? Promise.resolve([]) : this.prisma.product.findMany({ where: { active: true } }),
    ]);
    return buildReport({ type, from, to }, orders.map(toOrder), products.map(toProduct));
  }
}
