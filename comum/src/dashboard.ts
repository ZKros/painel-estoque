import { REVENUE_STATUSES } from './orders.js';
import type { Cents, Order, OrderStatus, Product } from './types.js';
import { ORDER_STATUSES } from './types.js';

export interface DashboardData {
  revenueMonth: Cents;
  /** Mesmo intervalo de dias do mês anterior, para a comparação ser justa. */
  revenuePrevMonth: Cents;
  ordersMonth: number;
  ordersPrevMonth: number;
  averageTicket: Cents;
  lowStockCount: number;
  /** Faturamento por dia nos últimos 30 dias (inclui dias sem venda). */
  salesByDay: { date: string; revenue: Cents; orders: number }[];
  /** Produtos mais vendidos por faturamento nos últimos 30 dias. */
  topProducts: { productId: string; name: string; quantity: number; revenue: Cents }[];
  ordersByStatus: { status: OrderStatus; count: number }[];
  recentOrders: Order[];
}

/** Chave de dia no fuso local, no formato AAAA-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const isRevenue = (o: Order) => REVENUE_STATUSES.includes(o.status);

export function computeDashboard(orders: readonly Order[], products: readonly Product[], now = new Date()): DashboardData {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last30Start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  // Compara com o mesmo intervalo do mês anterior (ex.: dias 1 a 19), não com o mês inteiro.
  const prevSamePeriodEnd = new Date(prevMonthStart.getTime() + (now.getTime() - monthStart.getTime()));

  let revenueMonth = 0;
  let revenuePrevMonth = 0;
  let ordersMonth = 0;
  let ordersPrevMonth = 0;

  const byDay = new Map<string, { revenue: number; orders: number }>();
  for (let i = 0; i < 30; i++) {
    const d = new Date(last30Start.getFullYear(), last30Start.getMonth(), last30Start.getDate() + i);
    byDay.set(dayKey(d), { revenue: 0, orders: 0 });
  }

  const productTotals = new Map<string, { name: string; quantity: number; revenue: number }>();
  const statusCount = new Map<OrderStatus, number>(ORDER_STATUSES.map((s) => [s, 0]));

  for (const order of orders) {
    const created = new Date(order.createdAt);
    if (created > now) continue;

    if (created >= last30Start) {
      statusCount.set(order.status, (statusCount.get(order.status) ?? 0) + 1);
    }
    if (!isRevenue(order)) continue;

    if (created >= monthStart) {
      revenueMonth += order.total;
      ordersMonth++;
    } else if (created >= prevMonthStart && created <= prevSamePeriodEnd) {
      revenuePrevMonth += order.total;
      ordersPrevMonth++;
    }

    if (created >= last30Start) {
      const day = byDay.get(dayKey(created));
      if (day) {
        day.revenue += order.total;
        day.orders++;
      }
      for (const item of order.items) {
        const entry = productTotals.get(item.productId) ?? { name: item.productName, quantity: 0, revenue: 0 };
        entry.quantity += item.quantity;
        entry.revenue += item.quantity * item.unitPrice;
        productTotals.set(item.productId, entry);
      }
    }
  }

  return {
    revenueMonth,
    revenuePrevMonth,
    ordersMonth,
    ordersPrevMonth,
    averageTicket: ordersMonth ? Math.round(revenueMonth / ordersMonth) : 0,
    lowStockCount: products.filter((p) => p.active && p.stock <= p.minStock).length,
    salesByDay: [...byDay].map(([date, v]) => ({ date, ...v })),
    topProducts: [...productTotals]
      .map(([productId, v]) => ({ productId, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5),
    ordersByStatus: [...statusCount].map(([status, count]) => ({ status, count })),
    recentOrders: [...orders]
      .filter((o) => new Date(o.createdAt) <= now)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6),
  };
}
