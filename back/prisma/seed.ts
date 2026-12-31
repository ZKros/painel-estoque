import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { generateSeed } from '@painel/shared';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Popula o banco com os mesmos dados fictícios da demonstração online
 * e cria o usuário admin@demo.com / demo123.
 */
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// Senha do admin: SEED_ADMIN_PASSWORD, ou demo123 fora de produção.
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? (process.env.NODE_ENV === 'production' ? undefined : 'demo123');

async function main() {
  if (!ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' && ADMIN_PASSWORD.length < 8)) {
    throw new Error('Em produção, defina SEED_ADMIN_PASSWORD com pelo menos 8 caracteres');
  }
  const { products, customers, orders } = generateSeed();

  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.product.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  await prisma.user.create({
    data: { name: 'Administrador', email: 'admin@demo.com', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10) },
  });

  await prisma.product.createMany({ data: products.map((p) => ({ ...p, createdAt: new Date(p.createdAt) })) });
  await prisma.customer.createMany({ data: customers.map((c) => ({ ...c, createdAt: new Date(c.createdAt) })) });

  for (const o of orders) {
    await prisma.order.create({
      data: {
        id: o.id,
        number: o.number,
        customerId: o.customerId,
        status: o.status,
        discount: o.discount,
        total: o.total,
        notes: o.notes,
        createdAt: new Date(o.createdAt),
        updatedAt: new Date(o.updatedAt),
        items: { create: o.items },
      },
    });
  }

  // Ajusta a sequência do número do pedido para continuar depois dos pedidos importados.
  await prisma.$executeRaw`SELECT setval(pg_get_serial_sequence('"Order"', 'number'), (SELECT MAX(number) FROM "Order"))`;

  console.log(`Seed: ${products.length} produtos, ${customers.length} clientes, ${orders.length} pedidos. Login: admin@demo.com${process.env.SEED_ADMIN_PASSWORD ? '' : ' / demo123'}`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
