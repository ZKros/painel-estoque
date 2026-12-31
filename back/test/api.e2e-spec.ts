import 'dotenv/config';
import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/main.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';

/**
 * Testes de ponta a ponta contra um PostgreSQL de verdade (DATABASE_URL).
 * Rode `npm run db:deploy && npm run db:seed` antes. Cada teste cria os próprios dados.
 */
describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  const run = Date.now().toString(36).toUpperCase();

  const auth = () => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    const res = await http().post('/api/auth/login').send({ email: 'admin@demo.com', password: 'demo123' }).expect(200);
    token = res.body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  async function createProduct(stock: number) {
    const res = await http()
      .post('/api/products')
      .set(auth())
      .send({ sku: `E2E-${run}-${Math.random().toString(36).slice(2, 7)}`, name: 'Produto E2E', category: 'Testes', price: 1000, cost: 500, stock, minStock: 1, active: true })
      .expect(201);
    return res.body as { id: string; stock: number };
  }

  async function createOrder(productId: string, quantity: number) {
    const customer = await prisma.customer.findFirstOrThrow();
    const res = await http()
      .post('/api/orders')
      .set(auth())
      .send({ customerId: customer.id, items: [{ productId, quantity }], discount: 0, notes: '' })
      .expect(201);
    return res.body as { id: string; status: string; total: number };
  }

  const stockOf = async (id: string) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  it('recusa acesso sem token e com senha errada', async () => {
    await http().get('/api/products').expect(401);
    await http().post('/api/auth/login').send({ email: 'admin@demo.com', password: 'errada123' }).expect(401);
  });

  it('valida o corpo com o schema compartilhado', async () => {
    const res = await http().post('/api/products').set(auth()).send({ sku: 'X', name: '', price: -1 }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain('Informe o nome');
  });

  it('recusa SKU duplicado com 409', async () => {
    const p = await createProduct(1);
    const sku = (await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).sku;
    await http().post('/api/products').set(auth()).send({ sku, name: 'Outro', category: 'Testes', price: 100, cost: 50, stock: 0, minStock: 0, active: true }).expect(409);
  });

  it('cria pedido pendente sem mexer no estoque e calcula o total', async () => {
    const p = await createProduct(10);
    const order = await createOrder(p.id, 3);
    expect(order.status).toBe('pending');
    expect(order.total).toBe(3000);
    expect(await stockOf(p.id)).toBe(10);
  });

  it('confirmar baixa o estoque e cancelar devolve', async () => {
    const p = await createProduct(10);
    const order = await createOrder(p.id, 4);

    await http().patch(`/api/orders/${order.id}/status`).set(auth()).send({ status: 'confirmed' }).expect(200);
    expect(await stockOf(p.id)).toBe(6);

    await http().patch(`/api/orders/${order.id}/status`).set(auth()).send({ status: 'canceled' }).expect(200);
    expect(await stockOf(p.id)).toBe(10);
  });

  it('recusa confirmar sem estoque (422) e transição inválida', async () => {
    const p = await createProduct(2);
    const order = await createOrder(p.id, 5);
    const res = await http().patch(`/api/orders/${order.id}/status`).set(auth()).send({ status: 'confirmed' }).expect(422);
    expect(res.body.message).toContain('Estoque insuficiente');

    await http().patch(`/api/orders/${order.id}/status`).set(auth()).send({ status: 'delivered' }).expect(422);
    expect(await stockOf(p.id)).toBe(2);
  });

  it('confirmações simultâneas nunca deixam o estoque negativo', async () => {
    const p = await createProduct(5);
    const orders = await Promise.all([createOrder(p.id, 3), createOrder(p.id, 3), createOrder(p.id, 3)]);

    const results = await Promise.all(
      orders.map((o) => http().patch(`/api/orders/${o.id}/status`).set(auth()).send({ status: 'confirmed' })),
    );

    const ok = results.filter((r) => r.status === 200).length;
    expect(ok).toBe(1);
    expect(await stockOf(p.id)).toBe(2);
  });

  it('dashboard e relatórios respondem no formato do contrato', async () => {
    const dash = await http().get('/api/dashboard').set(auth()).expect(200);
    expect(dash.body.salesByDay).toHaveLength(30);

    const report = await http().get('/api/reports?type=lowStock').set(auth()).expect(200);
    expect(report.body.columns.length).toBeGreaterThan(0);

    await http().get('/api/reports?type=invalido').set(auth()).expect(400);
  });

  describe('segurança', () => {
    it('envia cabeçalhos de segurança (helmet)', async () => {
      const res = await http().get('/api/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-security-policy']).toContain("default-src 'self'");
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('recusa token adulterado, com outro segredo ou sem assinatura', async () => {
      const [h, p] = token.split('.');
      const forged = JSON.parse(Buffer.from(p, 'base64url').toString());
      forged.name = 'Invasor';
      const tampered = `${h}.${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${token.split('.')[2]}`;
      const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${p}.`;
      const otherSecret = await new JwtService({ secret: 'outro-segredo-qualquer-com-32-caracteres!!' }).signAsync({ sub: 'x', email: 'x', name: 'x' });
      for (const t of [tampered, none, otherSecret]) {
        await http().get('/api/products').set({ Authorization: `Bearer ${t}` }).expect(401);
      }
    });

    it('parâmetros de busca repetidos ou inválidos dão 400, não 500', async () => {
      await http().get('/api/products?search=a&search=b').set(auth()).expect(400);
      await http().get('/api/customers?page=1&page=2').set(auth()).expect(400);
      await http().get('/api/orders?status=hackeado').set(auth()).expect(400);
      await http().get('/api/orders?from=ontem').set(auth()).expect(400);
      await http().get('/api/reports?type=sales&type=inventory').set(auth()).expect(400);
      await http().get('/api/products?search=%27%3B%20DROP%20TABLE%20%22Product%22%3B--').set(auth()).expect(200);
      expect(await prisma.product.count()).toBeGreaterThan(0);
    });

    it('recusa valores que estourariam o banco', async () => {
      const p = await createProduct(5);
      const customer = await prisma.customer.findFirstOrThrow();
      await http().post('/api/products').set(auth())
        .send({ sku: `BIG-${run}`, name: 'Caro', category: 'Testes', price: 99_999_999_999, cost: 1, stock: 1, minStock: 0, active: true })
        .expect(400);
      await http().post('/api/orders').set(auth())
        .send({ customerId: customer.id, items: [{ productId: p.id, quantity: 1_000_000 }], discount: 0, notes: '' })
        .expect(400);
    });

    it('registra senha errada e token inválido no log de segurança, sem dados pessoais', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      try {
        await http().post('/api/auth/login').send({ email: 'admin@demo.com', password: 'senha-errada' }).expect(401);
        await http().get('/api/products').set({ Authorization: 'Bearer token.que.nao.vale' }).expect(401);
        await http().get('/api/products').expect(401); // só deslogado: não é evento
        const lines = warn.mock.calls.map(([msg]) => String(msg));
        expect(lines).toEqual([
          expect.stringMatching(/^credenciais-invalidas ip=\S+ POST \/api\/auth\/login$/),
          expect.stringMatching(/^token-invalido ip=\S+ GET \/api\/products$/),
        ]);
        expect(lines.join(' ')).not.toContain('admin@demo.com');
      } finally {
        warn.mockRestore();
      }
    });

    it('não publica a documentação em produção', async () => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      let prod: INestApplication<App>;
      try {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        prod = configureApp(moduleRef.createNestApplication());
      } finally {
        process.env.NODE_ENV = previous;
      }
      await prod.init();
      try {
        await request(prod.getHttpServer()).get('/api/docs').expect(404);
        await request(prod.getHttpServer()).get('/api/docs-json').expect(404);
      } finally {
        await prod.close();
      }
      await http().get('/api/docs-json').expect(200);
    });

    it('limita tentativas de login por IP (429)', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) {
        statuses.push((await http().post('/api/auth/login').send({ email: 'ninguem@demo.com', password: 'errada123' })).status);
      }
      expect(statuses).toContain(429);
      expect(statuses.filter((s) => s === 401).length).toBeLessThanOrEqual(10);
    });
  });
});
