import { ORDER_STATUSES, STATUS_LABELS, formatDateTime, formatMoney, type OrderStatus } from '@painel/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { StatusBadge } from '@/components/order-status';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useDebounce } from '@/lib/use-debounce';

const PAGE_SIZE = 12;

export function OrdersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);

  useEffect(() => setPage(1), [debouncedSearch, status, from, to]);

  const params = { page, pageSize: PAGE_SIZE, search: debouncedSearch, status: status || undefined, from, to };
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['orders', params],
    queryFn: () => api.orders.list(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Acompanhe e atualize o status dos pedidos"
        actions={
          <Button onClick={() => navigate('/pedidos/novo')}>
            <Plus className="size-4" /> Novo pedido
          </Button>
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_180px_160px_160px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input placeholder="Buscar por número ou cliente" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" aria-label="Buscar pedidos" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | '')} aria-label="Filtrar por status">
            <option value="">Todos os status</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Data inicial" />
          <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Data final" />
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data?.data.length ? (
          <EmptyState title="Nenhum pedido encontrado" description="Ajuste os filtros ou registre um novo pedido." />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <thead>
                <tr>
                  <Th>Pedido</Th>
                  <Th>Cliente</Th>
                  <Th>Data</Th>
                  <Th className="text-right">Itens</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((o) => (
                  <tr key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/pedidos/${o.id}`)}>
                    <Td>
                      <Link to={`/pedidos/${o.id}`} className="font-medium text-brand-600 hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                        #{o.number}
                      </Link>
                    </Td>
                    <Td className="text-slate-900">{o.customerName}</Td>
                    <Td className="text-slate-600">{formatDateTime(o.createdAt)}</Td>
                    <Td className="text-right text-slate-600">{o.items.reduce((s, i) => s + i.quantity, 0)}</Td>
                    <Td className="text-right font-medium">{formatMoney(o.total)}</Td>
                    <Td>
                      <StatusBadge status={o.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />
          </div>
        )}
      </Card>
    </>
  );
}
