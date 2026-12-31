import { formatInt, formatMoney, parseMoney, productInputSchema, type Product, type ProductInput } from '@painel/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Pagination, Spinner, Table, Td, Th } from '@/components/ui/misc';
import { ConfirmDialog, Modal } from '@/components/ui/modal';
import { applyZodErrors, centsToInput } from '@/lib/forms';
import { useDebounce } from '@/lib/use-debounce';

const PAGE_SIZE = 10;

export function ProductsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const lowStock = searchParams.get('estoque') === 'baixo';
  const debouncedSearch = useDebounce(search);

  useEffect(() => setPage(1), [debouncedSearch, category, lowStock]);

  const params = { page, pageSize: PAGE_SIZE, search: debouncedSearch, category, lowStock };
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['products', params],
    queryFn: () => api.products.list(params),
    placeholderData: keepPreviousData,
  });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: api.products.categories });

  const remove = useMutation({
    mutationFn: (id: string) => api.products.remove(id),
    onSuccess: () => {
      toast.success('Produto excluído');
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleLowStock = () => {
    const next = new URLSearchParams(searchParams);
    if (lowStock) next.delete('estoque');
    else next.set('estoque', 'baixo');
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Produtos"
        description="Catálogo, preços e controle de estoque"
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Novo produto
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input placeholder="Buscar por nome, SKU ou categoria" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" aria-label="Buscar produtos" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48" aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Button variant={lowStock ? 'primary' : 'secondary'} onClick={toggleLowStock} aria-pressed={lowStock}>
            <AlertTriangle className="size-4" /> Estoque baixo
          </Button>
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data?.data.length ? (
          <EmptyState title="Nenhum produto encontrado" description="Ajuste os filtros ou cadastre um novo produto." />
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <thead>
                <tr>
                  <Th>Produto</Th>
                  <Th>Categoria</Th>
                  <Th className="text-right">Preço</Th>
                  <Th className="text-right">Margem</Th>
                  <Th className="text-right">Estoque</Th>
                  <Th>Situação</Th>
                  <Th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {data.data.map((p) => {
                  const low = p.stock <= p.minStock;
                  const margin = p.price ? ((p.price - p.cost) / p.price) * 100 : 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <Td>
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.sku}</p>
                      </Td>
                      <Td className="text-slate-600">{p.category}</Td>
                      <Td className="text-right font-medium">{formatMoney(p.price)}</Td>
                      <Td className="text-right text-slate-600">{margin.toFixed(0)}%</Td>
                      <Td className="text-right">
                        <span className={low && p.active ? 'font-semibold text-red-600' : ''}>{formatInt(p.stock)}</span>
                        <span className="text-xs text-slate-400"> / mín. {p.minStock}</span>
                      </Td>
                      <Td>
                        {!p.active ? (
                          <Badge>Inativo</Badge>
                        ) : low ? (
                          <Badge tone="red">
                            <AlertTriangle className="size-3" /> Repor
                          </Badge>
                        ) : (
                          <Badge tone="green">Ativo</Badge>
                        )}
                      </Td>
                      <Td>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleting(p)} aria-label={`Excluir ${p.name}`}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />
          </div>
        )}
      </Card>

      {editing && <ProductForm product={editing === 'new' ? null : editing} categories={categories} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!deleting}
        title="Excluir produto"
        message={
          <>
            Tem certeza que deseja excluir <strong>{deleting?.name}</strong>? Essa ação não pode ser desfeita. Produtos que já
            têm pedidos não podem ser excluídos, apenas desativados.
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

interface FormValues {
  sku: string;
  name: string;
  category: string;
  price: string;
  cost: string;
  stock: string;
  minStock: string;
  active: boolean;
}

function ProductForm({ product, categories, onClose }: { product: Product | null; categories: string[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: product
      ? {
          ...product,
          price: centsToInput(product.price),
          cost: centsToInput(product.cost),
          stock: String(product.stock),
          minStock: String(product.minStock),
        }
      : { sku: '', name: '', category: '', price: '', cost: '', stock: '0', minStock: '5', active: true },
  });

  const save = useMutation({
    mutationFn: (input: ProductInput) => (product ? api.products.update(product.id, input) : api.products.create(input)),
    onSuccess: () => {
      toast.success(product ? 'Produto atualizado' : 'Produto cadastrado');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: FormValues) => {
    // Os campos chegam como texto; converte e valida com o mesmo schema usado pela API.
    const parsed = productInputSchema.safeParse({
      ...values,
      price: parseMoney(values.price),
      cost: parseMoney(values.cost),
      stock: Number(values.stock),
      minStock: Number(values.minStock),
    });
    if (!parsed.success) return applyZodErrors(parsed.error, setError);
    save.mutate(parsed.data);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={product ? 'Editar produto' : 'Novo produto'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="product-form" loading={save.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome" error={errors.name?.message} className="sm:col-span-2">
          {(id) => <Input id={id} autoFocus error={errors.name?.message} {...register('name')} />}
        </Field>
        <Field label="SKU" error={errors.sku?.message}>
          {(id) => <Input id={id} error={errors.sku?.message} {...register('sku')} />}
        </Field>
        <Field label="Categoria" error={errors.category?.message}>
          {(id) => (
            <>
              <Input id={id} list="categories" error={errors.category?.message} {...register('category')} />
              <datalist id="categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Preço de venda (R$)" error={errors.price?.message}>
          {(id) => <Input id={id} inputMode="decimal" placeholder="0,00" error={errors.price?.message} {...register('price')} />}
        </Field>
        <Field label="Custo (R$)" error={errors.cost?.message}>
          {(id) => <Input id={id} inputMode="decimal" placeholder="0,00" error={errors.cost?.message} {...register('cost')} />}
        </Field>
        <Field label="Estoque atual" error={errors.stock?.message}>
          {(id) => <Input id={id} type="number" min={0} error={errors.stock?.message} {...register('stock')} />}
        </Field>
        <Field label="Estoque mínimo" error={errors.minStock?.message} hint="Abaixo disso, o produto entra no alerta de reposição.">
          {(id) => <Input id={id} type="number" min={0} error={errors.minStock?.message} {...register('minStock')} />}
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" className="size-4 rounded border-slate-300 accent-brand-600" {...register('active')} />
          Produto ativo (disponível para novos pedidos)
        </label>
      </form>
    </Modal>
  );
}
