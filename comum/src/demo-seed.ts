import { orderTotal } from './orders.js';
import type { Customer, Order, OrderItem, OrderStatus, Product } from './types.js';

/** Gerador pseudoaleatório com semente fixa: a demo sempre começa com os mesmos dados. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [nome, categoria, preço em reais, margem]
const CATALOG: [string, string, number, number][] = [
  ['Mouse sem fio Ergo', 'Informática', 89.9, 0.45],
  ['Teclado mecânico ABNT2', 'Informática', 249.9, 0.4],
  ['Monitor 24" Full HD', 'Informática', 899, 0.25],
  ['Webcam Full HD', 'Informática', 199.9, 0.4],
  ['SSD 480GB', 'Informática', 229.9, 0.3],
  ['Pendrive 64GB', 'Informática', 39.9, 0.5],
  ['Hub USB-C 7 em 1', 'Informática', 159.9, 0.45],
  ['Suporte para notebook', 'Informática', 119.9, 0.5],
  ['Headset com microfone', 'Áudio', 179.9, 0.4],
  ['Caixa de som Bluetooth', 'Áudio', 149.9, 0.4],
  ['Fone de ouvido intra-auricular', 'Áudio', 59.9, 0.5],
  ['Microfone condensador USB', 'Áudio', 329.9, 0.35],
  ['Cadeira de escritório', 'Escritório', 899, 0.3],
  ['Mesa para escritório 120cm', 'Escritório', 649, 0.3],
  ['Luminária de mesa LED', 'Escritório', 99.9, 0.45],
  ['Apoio para os pés', 'Escritório', 79.9, 0.5],
  ['Organizador de mesa', 'Escritório', 49.9, 0.55],
  ['Quadro branco 90x60', 'Escritório', 139.9, 0.45],
  ['Papel A4 (resma 500 folhas)', 'Papelaria', 32.9, 0.3],
  ['Caneta esferográfica (cx. 50)', 'Papelaria', 54.9, 0.45],
  ['Caderno universitário 10 matérias', 'Papelaria', 29.9, 0.5],
  ['Grampeador de mesa', 'Papelaria', 34.9, 0.5],
  ['Post-it 76x76 (pct. 4)', 'Papelaria', 24.9, 0.55],
  ['Marca-texto (kit 6 cores)', 'Papelaria', 19.9, 0.55],
  ['Pasta suspensa (cx. 50)', 'Papelaria', 69.9, 0.45],
  ['Cabo HDMI 2m', 'Acessórios', 29.9, 0.6],
  ['Carregador USB-C 65W', 'Acessórios', 139.9, 0.45],
  ['Mousepad grande', 'Acessórios', 49.9, 0.6],
  ['Filtro de linha 6 tomadas', 'Acessórios', 59.9, 0.5],
  ['Mochila para notebook', 'Acessórios', 189.9, 0.45],
  ['Capa para notebook 15"', 'Acessórios', 69.9, 0.55],
  ['Cabo de rede Cat6 5m', 'Acessórios', 24.9, 0.6],
];

const FIRST = ['Ana', 'Bruno', 'Carla', 'Diego', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Larissa', 'Marcos', 'Natália', 'Otávio', 'Paula', 'Rafael', 'Sofia', 'Thiago', 'Vanessa', 'Lucas'];
const LAST = ['Almeida', 'Barbosa', 'Cardoso', 'Dias', 'Ferreira', 'Gomes', 'Lima', 'Martins', 'Nogueira', 'Oliveira', 'Pereira', 'Ribeiro', 'Santos', 'Souza', 'Teixeira'];
const COMPANIES = ['Escritório Contábil Horizonte', 'Clínica Bem Viver', 'Construtora Pedra Azul', 'Agência Maré Digital', 'Colégio Novo Saber', 'Advocacia Moreira & Lopes', 'Imobiliária Porto Seguro', 'Studio Arquitetura Viva', 'Padaria Pão Dourado', 'Academia Corpo em Forma'];
const CITIES: [string, string][] = [['Vitória', 'ES'], ['Vila Velha', 'ES'], ['Serra', 'ES'], ['Cariacica', 'ES'], ['Guarapari', 'ES'], ['Linhares', 'ES'], ['Rio de Janeiro', 'RJ'], ['Belo Horizonte', 'MG'], ['São Paulo', 'SP']];

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.');

export interface DemoData {
  products: Product[];
  customers: Customer[];
  orders: Order[];
  nextOrderNumber: number;
  generatedAt: string;
}

export function generateSeed(now = new Date()): DemoData {
  const rand = mulberry32(20261219);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('');
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

  const products: Product[] = CATALOG.map(([name, category, price, margin], i) => {
    const priceCents = Math.round(price * 100);
    const minStock = int(3, 12);
    // Alguns produtos começam abaixo do mínimo, para o alerta de estoque baixo aparecer.
    const stock = i % 7 === 3 ? int(0, minStock) : int(minStock + 5, 120);
    return {
      id: `prd_${String(i + 1).padStart(3, '0')}`,
      sku: `${category.slice(0, 3).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}-${String(1000 + i * 7)}`,
      name,
      category,
      price: priceCents,
      cost: Math.round(priceCents * (1 - margin)),
      stock,
      minStock,
      active: i !== CATALOG.length - 1,
      createdAt: daysAgo(200 + int(0, 60)).toISOString(),
    };
  });

  const customers: Customer[] = [];
  for (let i = 0; i < 42; i++) {
    const isCompany = i % 4 === 0 && i / 4 < COMPANIES.length;
    const name = isCompany ? COMPANIES[i / 4]! : `${pick(FIRST)} ${pick(LAST)}`;
    const [city, state] = pick(CITIES);
    customers.push({
      id: `cli_${String(i + 1).padStart(3, '0')}`,
      name,
      email: `${slug(name).split('.').slice(0, 2).join('.')}@exemplo.com.br`,
      phone: `(27) 9${digits(4)}-${digits(4)}`,
      document: isCompany
        ? `${digits(2)}.${digits(3)}.${digits(3)}/0001-${digits(2)}`
        : `${digits(3)}.${digits(3)}.${digits(3)}-${digits(2)}`,
      city,
      state,
      createdAt: daysAgo(int(185, 400)).toISOString(),
    });
  }

  const activeProducts = products.filter((p) => p.active);
  const orders: Order[] = [];
  let number = 1001;

  for (let day = 180; day >= 0; day--) {
    const date = daysAgo(day);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    // Leve tendência de crescimento ao longo do período.
    const count = Math.max(0, int(weekend ? 0 : 1, weekend ? 2 : 4) + (day < 60 ? int(0, 1) : 0));

    for (let k = 0; k < count; k++) {
      const customer = pick(customers);
      const lineCount = int(1, 4);
      const chosen = new Map<string, OrderItem>();
      for (let l = 0; l < lineCount; l++) {
        const p = pick(activeProducts);
        const cheap = p.price < 10000;
        const existing = chosen.get(p.id);
        const quantity = cheap ? int(1, 6) : int(1, 2);
        if (existing) existing.quantity += quantity;
        else chosen.set(p.id, { productId: p.id, productName: p.name, sku: p.sku, quantity, unitPrice: p.price });
      }
      const items = [...chosen.values()];
      const sub = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      const discount = rand() < 0.2 ? Math.round(sub * pick([0.05, 0.1])) : 0;

      let status: OrderStatus;
      const r = rand();
      if (day > 10) status = r < 0.07 ? 'canceled' : 'delivered';
      else if (day > 4) status = r < 0.05 ? 'canceled' : r < 0.6 ? 'delivered' : 'shipped';
      else status = r < 0.35 ? 'pending' : r < 0.7 ? 'confirmed' : r < 0.9 ? 'shipped' : 'canceled';

      const created = new Date(date);
      created.setHours(int(8, 18), int(0, 59), int(0, 59), 0);
      if (created > now) created.setTime(now.getTime() - int(5, 120) * 60_000);

      orders.push({
        id: `ped_${number}`,
        number,
        customerId: customer.id,
        customerName: customer.name,
        status,
        items,
        discount,
        total: orderTotal(items, discount),
        notes: '',
        createdAt: created.toISOString(),
        updatedAt: created.toISOString(),
      });
      number++;
    }
  }

  return { products, customers, orders, nextOrderNumber: number, generatedAt: now.toISOString() };
}
