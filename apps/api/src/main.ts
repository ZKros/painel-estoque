import 'dotenv/config';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { BusinessErrorFilter } from './common/business-error.filter.js';

/** Configuração compartilhada entre o servidor e os testes e2e. */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new BusinessErrorFilter());
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',') });

  const config = new DocumentBuilder()
    .setTitle('Painel de Pedidos e Estoque')
    .setDescription('API REST do painel: autenticação JWT, produtos, clientes, pedidos, dashboard e relatórios.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  return app;
}

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API em http://localhost:${port}/api · documentação em http://localhost:${port}/api/docs`);
}

if (process.env.NODE_ENV !== 'test') await bootstrap();
