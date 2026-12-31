import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { customerInputSchema, type CustomerInput } from '@painel/shared';
import { customerListQuery, type ListQuery } from '../common/list-query.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CustomersService } from './customers.service.js';

@ApiTags('customers')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'search', required: false })
  list(@Query(new ZodValidationPipe(customerListQuery)) query: ListQuery) {
    return this.customers.list(query);
  }

  @Get('all')
  all() {
    return this.customers.all();
  }

  @Post()
  create(@Body(new ZodValidationPipe(customerInputSchema)) body: CustomerInput) {
    return this.customers.create(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(customerInputSchema)) body: CustomerInput) {
    return this.customers.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.customers.remove(id);
  }
}
