import { customerInputSchema, formatDate, type Customer, type CustomerInput } from '@painel/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Card, EmptyState, ErrorState, PageHeader, Pagination, Spinner, Table, Td, Th } from '@/components/ui/misc';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { applyZodErrors } from '@/lib/forms';
import { useDebounce } from '@/lib/use-debounce';

const PAGE_SIZE = 10;

export function CustomersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const debouncedSearch = useDebounce(search);

  useEffect(() => setPage(1), [debouncedSearch]);

  const params = { page, pageSize: PAGE_SIZE, search: debouncedSearch };
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['customers', params],
    queryFn: () => api.customers.list(params),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.customers.remove(id),
    onSuccess: () => {
      toast.success('Cliente excluído');
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Cadastro de clientes pessoa física e jurídica"
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Novo cliente
          </Button>
        }
      />

      <Card>
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input placeholder="Buscar por nome, e-mail, documento ou cidade" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" aria-label="Buscar clientes" />
          </div>
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data?.data.length ? (
          <EmptyState title="Nenhum cliente encontrado" description="Ajuste a busca ou cadastre um novo cliente." />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Contato</Th>
                  <Th>CPF / CNPJ</Th>
                  <Th>Cidade</Th>
                  <Th>Cliente desde</Th>
                  <Th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {data.data.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{c.name}</Td>
                    <Td>
                      <p className="text-slate-700">{c.email}</p>
                      <p className="text-xs text-slate-500">{c.phone}</p>
                    </Td>
                    <Td className="text-slate-600 tabular-nums">{c.document}</Td>
                    <Td className="text-slate-600">
                      {c.city}/{c.state}
                    </Td>
                    <Td className="text-slate-600">{formatDate(c.createdAt)}</Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`Editar ${c.name}`}>
                          <Pencil className="size-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(c)} aria-label={`Excluir ${c.name}`}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />
          </div>
        )}
      </Card>

      {editing && <CustomerForm customer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!deleting}
        title="Excluir cliente"
        message={
          <>
            Tem certeza que deseja excluir <strong>{deleting?.name}</strong>? Clientes com pedidos não podem ser excluídos.
          </>
        }
        confirmLabel="Excluir"
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

function CustomerForm({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CustomerInput>({
    defaultValues: customer ?? { name: '', email: '', phone: '', document: '', city: '', state: 'ES' },
  });

  const save = useMutation({
    mutationFn: (input: CustomerInput) => (customer ? api.customers.update(customer.id, input) : api.customers.create(input)),
    onSuccess: () => {
      toast.success(customer ? 'Cliente atualizado' : 'Cliente cadastrado');
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: CustomerInput) => {
    const parsed = customerInputSchema.safeParse(values);
    if (!parsed.success) return applyZodErrors(parsed.error, setError);
    save.mutate(parsed.data);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={customer ? 'Editar cliente' : 'Novo cliente'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="customer-form" loading={save.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome ou razão social" error={errors.name?.message} className="sm:col-span-2">
          {(id) => <Input id={id} autoFocus error={errors.name?.message} {...register('name')} />}
        </Field>
        <Field label="E-mail" error={errors.email?.message}>
          {(id) => <Input id={id} type="email" error={errors.email?.message} {...register('email')} />}
        </Field>
        <Field label="Telefone" error={errors.phone?.message}>
          {(id) => <Input id={id} type="tel" placeholder="(27) 99999-9999" error={errors.phone?.message} {...register('phone')} />}
        </Field>
        <Field label="CPF ou CNPJ" error={errors.document?.message} className="sm:col-span-2">
          {(id) => <Input id={id} error={errors.document?.message} {...register('document')} />}
        </Field>
        <Field label="Cidade" error={errors.city?.message}>
          {(id) => <Input id={id} error={errors.city?.message} {...register('city')} />}
        </Field>
        <Field label="UF" error={errors.state?.message}>
          {(id) => <Input id={id} maxLength={2} className="uppercase" error={errors.state?.message} {...register('state')} />}
        </Field>
      </form>
    </Modal>
  );
}
