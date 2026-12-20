import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ORDER_STATUSES, orderInputSchema, orderStatusInputSchema, type OrderInput, type OrderStatusInput } from '@painel/shared';
import { orderListQuery, type ListQuery } from '../common/list-query.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { OrdersService } from './orders.service.js';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'search', required: false, description: 'Número do pedido ou nome do cliente' })
  @ApiQuery({ name: 'status', required: false, enum: ORDER_STATUSES })
  @ApiQuery({ name: 'from', required: false, description: 'AAAA-MM-DD' })
  @ApiQuery({ name: 'to', required: false, description: 'AAAA-MM-DD' })
  list(@Query(new ZodValidationPipe(orderListQuery)) query: ListQuery) {
    return this.orders.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.get(id);
  }

  @Post()
  create(@Body(new ZodValidationPipe(orderInputSchema)) body: OrderInput) {
    return this.orders.create(body);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body(new ZodValidationPipe(orderStatusInputSchema)) body: OrderStatusInput) {
    return this.orders.updateStatus(id, body.status);
  }
}
