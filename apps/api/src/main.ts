import 'dotenv/config';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { BusinessErrorFilter } from './common/business-error.filter.js';

/** Configuração compartilhada entre o servidor e os testes e2e. */
export function configureApp(app: INestApplication) {
  const express = app as NestExpressApplication;
  // Atrás de um proxy (Render, Nginx...), defina TRUST_PROXY=1 para o limite por IP ver o IP real.
  if (process.env.TRUST_PROXY) express.set('trust proxy', Number(process.env.TRUST_PROXY));

  // Cabeçalhos de segurança. A documentação (Swagger UI) precisa de scripts inline, então lá a CSP é relaxada.
  const strict = helmet();
  const docs = helmet({ contentSecurityPolicy: false });
  express.use((req: { path: string }, res: unknown, next: () => void) =>
    (req.path.startsWith('/api/docs') ? docs : strict)(req as never, res as never, next),
  );

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new BusinessErrorFilter());
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',') });

  // Documentação ligada em desenvolvimento; em produção só com SWAGGER=true.
  if (process.env.NODE_ENV === 'production' && process.env.SWAGGER !== 'true') return app;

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
