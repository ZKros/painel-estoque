import { ORDER_TRANSITIONS, STATUS_LABELS, formatDateTime, formatMoney, subtotal, type OrderStatus } from '@painel/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { ArrowLeft, Check } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/order-status';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/modal';

const FLOW: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered'];

const ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Confirmar pedido',
  shipped: 'Marcar como enviado',
  delivered: 'Marcar como entregue',
  canceled: 'Cancelar pedido',
};

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<OrderStatus | null>(null);
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: ['order', id], queryFn: () => api.orders.get(id) });

  const update = useMutation({
    mutationFn: (status: OrderStatus) => api.orders.updateStatus(id, status),
    onSuccess: (updated) => {
      toast.success(`Pedido ${STATUS_LABELS[updated.status].toLowerCase()}`);
      queryClient.setQueryData(['order', id], updated);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setPending(null);
    },
    onError: (err) => {
      toast.error(err.message);
      setPending(null);
    },
  });

  if (isLoading) return <Spinner />;
  if (error || !order) return <ErrorState error={error} onRetry={refetch} />;

  const next = ORDER_TRANSITIONS[order.status];
  const currentStep = FLOW.indexOf(order.status);

  const confirmMessage: Partial<Record<OrderStatus, string>> = {
    confirmed: 'Ao confirmar, as quantidades dos itens serão baixadas do estoque.',
    canceled:
      order.status === 'pending'
        ? 'O pedido será cancelado. Como ainda não foi confirmado, o estoque não muda.'
        : 'O pedido será cancelado e as quantidades voltarão para o estoque.',
  };

  return (
    <>
      <Link to="/pedidos" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="size-4" /> Voltar para pedidos
      </Link>
      <PageHeader
        title={`Pedido #${order.number}`}
        description={`Criado em ${formatDateTime(order.createdAt)} · atualizado em ${formatDateTime(order.updatedAt)}`}
        actions={next.map((s) => (
          <Button key={s} variant={s === 'canceled' ? 'secondary' : 'primary'} onClick={() => (confirmMessage[s] ? setPending(s) : update.mutate(s))} loading={update.isPending && update.variables === s}>
            {ACTION_LABELS[s]}
          </Button>
        ))}
      />

      <Card className="mb-4 p-5">
        {order.status === 'canceled' ? (
          <div className="flex items-center gap-3">
            <StatusBadge status="canceled" />
            <span className="text-sm text-slate-500">Este pedido foi cancelado.</span>
          </div>
        ) : (
          <ol className="flex items-center">
            {FLOW.map((step, i) => {
              const done = i <= currentStep;
              return (
                <li key={step} className={clsx('flex items-center', i < FLOW.length - 1 && 'flex-1')}>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className={clsx('grid size-8 place-items-center rounded-full text-sm font-semibold', done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400')}>
                      {done ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className={clsx('text-xs font-medium', done ? 'text-slate-900' : 'text-slate-400')}>{STATUS_LABELS[step]}</span>
                  </div>
                  {i < FLOW.length - 1 && <div className={clsx('mx-2 mb-5 h-0.5 flex-1', i < currentStep ? 'bg-brand-600' : 'bg-slate-200')} />}
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="p-5 pb-3 font-semibold text-slate-900">Itens</h2>
          <Table>
            <thead>
              <tr>
                <Th>Produto</Th>
                <Th className="text-right">Qtd.</Th>
                <Th className="text-right">Preço unit.</Th>
                <Th className="text-right">Subtotal</Th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.productId}>
                  <Td>
                    <p className="font-medium text-slate-900">{i.productName}</p>
                    <p className="text-xs text-slate-500">{i.sku}</p>
                  </Td>
                  <Td className="text-right">{i.quantity}</Td>
                  <Td className="text-right">{formatMoney(i.unitPrice)}</Td>
                  <Td className="text-right font-medium">{formatMoney(i.quantity * i.unitPrice)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <dl className="space-y-2 p-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd>{formatMoney(subtotal(order.items))}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Desconto</dt>
                <dd className="text-red-600">− {formatMoney(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
              <dt>Total</dt>
              <dd>{formatMoney(order.total)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="h-fit space-y-4 p-5">
          <div>
            <h2 className="mb-1 text-sm font-medium text-slate-500">Cliente</h2>
            <p className="font-medium text-slate-900">{order.customerName}</p>
          </div>
          <div>
            <h2 className="mb-1 text-sm font-medium text-slate-500">Status</h2>
            <StatusBadge status={order.status} />
          </div>
          {order.notes && (
            <div>
              <h2 className="mb-1 text-sm font-medium text-slate-500">Observações</h2>
              <p className="text-sm whitespace-pre-line text-slate-700">{order.notes}</p>
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={!!pending}
        title={pending ? (ACTION_LABELS[pending] ?? '') : ''}
        message={pending ? confirmMessage[pending] : ''}
        confirmLabel={pending === 'canceled' ? 'Cancelar pedido' : 'Confirmar'}
        danger={pending === 'canceled'}
        loading={update.isPending}
        onConfirm={() => pending && update.mutate(pending)}
        onClose={() => setPending(null)}
      />
    </>
  );
}
