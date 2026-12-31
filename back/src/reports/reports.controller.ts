import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { REPORT_TYPES, type ReportType } from '@painel/shared';
import { ReportsService } from './reports.service.js';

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
