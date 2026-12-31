import { STATUS_LABELS, formatDateTime, formatInt, formatMoney, percentChange } from '@painel/shared';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, DollarSign, Receipt, ShoppingCart } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '@/api';
import { STATUS_COLORS, StatusBadge } from '@/components/order-status';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';

const shortMoney = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100);

const dayLabel = (key: string) => key.slice(8, 10) + '/' + key.slice(5, 7);

export function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard.get });

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;

  const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const statusData = data.ordersByStatus.filter((s) => s.count > 0);

  return (
    <>
      <PageHeader title="Dashboard" description={`Resumo de vendas de ${monthName} e dos últimos 30 dias`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={<DollarSign className="size-5" />}
          label="Faturamento no mês"
          value={formatMoney(data.revenueMonth)}
          change={percentChange(data.revenueMonth, data.revenuePrevMonth)}
        />
        <Kpi
          icon={<ShoppingCart className="size-5" />}
          label="Pedidos no mês"
          value={formatInt(data.ordersMonth)}
          change={percentChange(data.ordersMonth, data.ordersPrevMonth)}
        />
        <Kpi icon={<Receipt className="size-5" />} label="Ticket médio" value={formatMoney(data.averageTicket)} />
        <Link to="/produtos?estoque=baixo" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-brand-500">
          <Kpi
            icon={<AlertTriangle className="size-5" />}
            label="Produtos com estoque baixo"
            value={formatInt(data.lowStockCount)}
            tone={data.lowStockCount > 0 ? 'warning' : 'default'}
            footer="Ver produtos →"
          />
        </Link>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <h2 className="font-semibold text-slate-900">Faturamento diário</h2>
          <p className="text-sm text-slate-500">Últimos 30 dias</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer>
              <AreaChart data={data.salesByDay} margin={{ left: 8, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tickFormatter={dayLabel} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tickFormatter={shortMoney} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} width={70} />
                <Tooltip
                  formatter={(value) => [formatMoney(Number(value)), 'Faturamento']}
                  labelFormatter={(label) => dayLabel(String(label))}
                  contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Pedidos por status</h2>
          <p className="text-sm text-slate-500">Últimos 30 dias</p>
          <div className="mt-2 h-48">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="status" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {statusData.map((s) => (
                    <Cell key={s.status} fill={STATUS_COLORS[s.status]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value, _name, item) => [formatInt(Number(value)), STATUS_LABELS[item.payload.status as keyof typeof STATUS_LABELS]]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {data.ordersByStatus.map((s) => (
              <li key={s.status} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="size-2.5 rounded-full" style={{ background: STATUS_COLORS[s.status] }} />
                  {STATUS_LABELS[s.status]}
                </span>
                <span className="font-medium text-slate-900">{formatInt(s.count)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Produtos mais vendidos</h2>
          <p className="text-sm text-slate-500">Por faturamento, últimos 30 dias</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <BarChart data={data.topProducts} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tickFormatter={shortMoney} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [formatMoney(Number(value)), 'Faturamento']} contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0' }} />
                <Bar dataKey="revenue" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between p-5 pb-3">
            <div>
              <h2 className="font-semibold text-slate-900">Pedidos recentes</h2>
              <p className="text-sm text-slate-500">Os últimos pedidos recebidos</p>
            </div>
            <Link to="/pedidos" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Ver todos
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {data.recentOrders.map((o) => (
              <li key={o.id}>
                <Link to={`/pedidos/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      #{o.number} · {o.customerName}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={o.status} />
                    <span className="w-24 text-right text-sm font-medium">{formatMoney(o.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

interface KpiProps {
  icon: ReactNode;
  label: string;
  value: string;
  change?: number | null;
  tone?: 'default' | 'warning';
  footer?: string;
}

function Kpi({ icon, label, value, change, tone = 'default', footer }: KpiProps) {
  return (
    <Card className="h-full p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={clsx('grid size-9 place-items-center rounded-lg', tone === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-brand-50 text-brand-600')}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {change !== undefined && (
        <p className="mt-1 text-xs text-slate-500">
          {change === null ? (
            'Sem dados do mês anterior'
          ) : (
            <>
              <span className={clsx('inline-flex items-center font-medium', change >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                {change >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                {Math.abs(change).toFixed(1).replace('.', ',')}%
              </span>{' '}
              vs. mesmo período do mês anterior
            </>
          )}
        </p>
      )}
      {footer && <p className="mt-1 text-xs font-medium text-brand-600">{footer}</p>}
    </Card>
  );
}
