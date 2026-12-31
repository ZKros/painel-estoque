import { STATUS_LABELS, type OrderStatus } from '@painel/shared';
import { clsx } from 'clsx';

const statusStyles: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  confirmed: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  shipped: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  canceled: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#f59e0b',
  confirmed: '#3b82f6',
  shipped: '#8b5cf6',
  delivered: '#10b981',
  canceled: '#94a3b8',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', statusStyles[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}
