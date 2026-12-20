import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Vazio quando não configurada, para o `prisma generate` funcionar sem banco (ex.: no CI).
    url: process.env.DATABASE_URL ?? '',
  },
});
