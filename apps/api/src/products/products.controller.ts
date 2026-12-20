import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { productInputSchema, type ProductInput } from '@painel/shared';
import { productListQuery, type ListQuery } from '../common/list-query.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'lowStock', required: false, enum: ['true', 'false'] })
  list(@Query(new ZodValidationPipe(productListQuery)) query: ListQuery) {
    return this.products.list(query);
  }

  @Get('all')
  all() {
    return this.products.all();
  }

  @Get('categories')
  categories() {
    return this.products.categories();
  }

  @Post()
  create(@Body(new ZodValidationPipe(productInputSchema)) body: ProductInput) {
    return this.products.create(body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(productInputSchema)) body: ProductInput) {
    return this.products.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.products.remove(id);
  }
}
