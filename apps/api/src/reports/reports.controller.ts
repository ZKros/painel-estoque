import { BadRequestException, Controller, Get, Injectable, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { REPORT_META, REPORT_TYPES, buildReport, type Report, type ReportType } from '@painel/shared';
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

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @ApiQuery({ name: 'type', enum: REPORT_TYPES })
  @ApiQuery({ name: 'from', required: false, description: 'AAAA-MM-DD' })
  @ApiQuery({ name: 'to', required: false, description: 'AAAA-MM-DD' })
  get(@Query('type') type: unknown, @Query('from') from?: unknown, @Query('to') to?: unknown) {
    if (typeof type !== 'string' || !REPORT_TYPES.includes(type as ReportType)) {
      throw new BadRequestException(`Tipo de relatório inválido. Use: ${REPORT_TYPES.join(', ')}`);
    }
    if ((from !== undefined && typeof from !== 'string') || (to !== undefined && typeof to !== 'string')) {
      throw new BadRequestException('Datas inválidas. Use AAAA-MM-DD.');
    }
    return this.reports.get(type as ReportType, from, to);
  }
}
