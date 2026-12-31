import { REVENUE_STATUSES, STATUS_LABELS } from './orders.js';
import type { Order, Product } from './types.js';

export const REPORT_TYPES = ['sales', 'salesByProduct', 'inventory', 'lowStock'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export type ColumnType = 'text' | 'int' | 'money' | 'date';

export interface ReportColumn {
  key: string;
  label: string;
  type: ColumnType;
}

export type ReportRow = Record<string, string | number>;

export interface Report {
  type: ReportType;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  /** Linha de totais, com valores apenas nas colunas somáveis. */
  totals: ReportRow | null;
}

export interface ReportParams {
  type: ReportType;
  /** Início do período (AAAA-MM-DD), usado nos relatórios de vendas. */
  from?: string;
  /** Fim do período (AAAA-MM-DD), inclusivo. */
  to?: string;
}

export const REPORT_META: Record<ReportType, { title: string; description: string; usesPeriod: boolean }> = {
  sales: {
    title: 'Vendas por período',
    description: 'Pedidos confirmados, enviados e entregues no período, com cliente e valor.',
    usesPeriod: true,
  },
  salesByProduct: {
    title: 'Vendas por produto',
    description: 'Quantidade vendida e faturamento de cada produto no período.',
    usesPeriod: true,
  },
  inventory: {
    title: 'Posição de estoque',
    description: 'Estoque atual de todos os produtos ativos, com valor de custo e de venda.',
    usesPeriod: false,
  },
  lowStock: {
    title: 'Estoque baixo',
    description: 'Produtos ativos no estoque mínimo ou abaixo dele, para reposição.',
    usesPeriod: false,
  },
};

function inPeriod(iso: string, from?: string, to?: string): boolean {
  const day = iso.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
}

function periodLabel(from?: string, to?: string): string {
  const fmt = (d: string) => d.split('-').reverse().join('/');
  if (from && to) return `Período: ${fmt(from)} a ${fmt(to)}`;
  if (from) return `A partir de ${fmt(from)}`;
  if (to) return `Até ${fmt(to)}`;
  return 'Todo o período';
}

function sumColumns(rows: ReportRow[], keys: string[]): ReportRow {
  const totals: ReportRow = {};
  for (const key of keys) totals[key] = rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
  return totals;
}

export function buildReport(params: ReportParams, orders: readonly Order[], products: readonly Product[]): Report {
  const { type, from, to } = params;
  const meta = REPORT_META[type];

  switch (type) {
    case 'sales': {
      const rows = orders
        .filter((o) => REVENUE_STATUSES.includes(o.status) && inPeriod(o.createdAt, from, to))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((o) => ({
          number: `#${o.number}`,
          date: o.createdAt,
          customer: o.customerName,
          status: STATUS_LABELS[o.status],
          items: o.items.reduce((s, i) => s + i.quantity, 0),
          discount: o.discount,
          total: o.total,
        }));
      return {
        type,
        title: meta.title,
        subtitle: periodLabel(from, to),
        columns: [
          { key: 'number', label: 'Pedido', type: 'text' },
          { key: 'date', label: 'Data', type: 'date' },
          { key: 'customer', label: 'Cliente', type: 'text' },
          { key: 'status', label: 'Status', type: 'text' },
          { key: 'items', label: 'Itens', type: 'int' },
          { key: 'discount', label: 'Desconto', type: 'money' },
          { key: 'total', label: 'Total', type: 'money' },
        ],
        rows,
        totals: rows.length ? { number: 'Total', ...sumColumns(rows, ['items', 'discount', 'total']) } : null,
      };
    }

    case 'salesByProduct': {
      const byProduct = new Map<string, ReportRow & { quantity: number; revenue: number }>();
      for (const o of orders) {
        if (!REVENUE_STATUSES.includes(o.status) || !inPeriod(o.createdAt, from, to)) continue;
        for (const i of o.items) {
          const row = byProduct.get(i.productId) ?? { sku: i.sku, name: i.productName, quantity: 0, revenue: 0 };
          row.quantity += i.quantity;
          row.revenue += i.quantity * i.unitPrice;
          byProduct.set(i.productId, row);
        }
      }
      const rows = [...byProduct.values()].sort((a, b) => b.revenue - a.revenue);
      return {
        type,
        title: meta.title,
        subtitle: periodLabel(from, to),
        columns: [
          { key: 'sku', label: 'SKU', type: 'text' },
          { key: 'name', label: 'Produto', type: 'text' },
          { key: 'quantity', label: 'Qtd. vendida', type: 'int' },
          { key: 'revenue', label: 'Faturamento', type: 'money' },
        ],
        rows,
        totals: rows.length ? { sku: 'Total', ...sumColumns(rows, ['quantity', 'revenue']) } : null,
      };
    }

    case 'inventory':
    case 'lowStock': {
      const rows = products
        .filter((p) => p.active && (type === 'inventory' || p.stock <= p.minStock))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((p) => ({
          sku: p.sku,
          name: p.name,
          category: p.category,
          stock: p.stock,
          minStock: p.minStock,
          cost: p.cost,
          price: p.price,
          stockValue: p.cost * p.stock,
        }));
      return {
        type,
        title: meta.title,
        subtitle: `Posição em ${new Date().toLocaleDateString('pt-BR')}`,
        columns: [
          { key: 'sku', label: 'SKU', type: 'text' },
          { key: 'name', label: 'Produto', type: 'text' },
          { key: 'category', label: 'Categoria', type: 'text' },
          { key: 'stock', label: 'Estoque', type: 'int' },
          { key: 'minStock', label: 'Mínimo', type: 'int' },
          { key: 'cost', label: 'Custo', type: 'money' },
          { key: 'price', label: 'Preço', type: 'money' },
          { key: 'stockValue', label: 'Valor em estoque (custo)', type: 'money' },
        ],
        rows,
        totals: rows.length ? { sku: 'Total', ...sumColumns(rows, ['stock', 'stockValue']) } : null,
      };
    }
  }
}
