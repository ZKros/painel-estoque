import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { AuthModule } from './auth/auth.module.js';
import { Public } from './auth/auth.guard.js';
import { CustomersController } from './customers/customers.controller.js';
import { CustomersService } from './customers/customers.service.js';
import { DashboardController, DashboardService } from './dashboard/dashboard.controller.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsController } from './products/products.controller.js';
import { ProductsService } from './products/products.service.js';
import { ReportsController, ReportsService } from './reports/reports.controller.js';

@ApiTags('health')
@Controller('health')
class HealthController {
  @Public()
  @Get()
  health() {
    return { status: 'ok' };
  }
}

@Module({
  // Limite geral por IP; o login tem um limite próprio, bem menor.
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]), PrismaModule, AuthModule],
  controllers: [HealthController, ProductsController, CustomersController, OrdersController, DashboardController, ReportsController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }, ProductsService, CustomersService, OrdersService, DashboardService, ReportsService],
})
export class AppModule {}
