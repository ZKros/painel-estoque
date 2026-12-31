import { formatMoney, orderInputSchema, parseMoney, subtotal, type OrderInput } from '@painel/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';

interface FormValues {
  customerId: string;
  items: { productId: string; quantity: string }[];
  discount: string;
  notes: string;
}

export function OrderNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const customers = useQuery({ queryKey: ['customers', 'all'], queryFn: api.customers.all });
  const products = useQuery({ queryKey: ['products', 'all'], queryFn: api.products.all });

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { customerId: '', items: [{ productId: '', quantity: '1' }], discount: '', notes: '' },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = useWatch({ control, name: 'items' });
  const watchedDiscount = useWatch({ control, name: 'discount' });

  const create = useMutation({
    mutationFn: (input: OrderInput) => api.orders.create(input),
    onSuccess: (order) => {
      toast.success(`Pedido #${order.number} criado`);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/pedidos/${order.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  if (customers.isLoading || products.isLoading) return <Spinner />;
  if (customers.error || products.error) return <ErrorState error={customers.error ?? products.error} />;

  const activeProducts = (products.data ?? []).filter((p) => p.active);
  const byId = new Map(activeProducts.map((p) => [p.id, p]));

  const lines = watchedItems.map((item) => {
    const product = byId.get(item.productId);
    const quantity = Number(item.quantity) || 0;
    return { product, quantity, unitPrice: product?.price ?? 0 };
  });
  const sub = subtotal(lines);
  const discount = parseMoney(watchedDiscount || '0');
  const total = sub - (Number.isNaN(discount) ? 0 : discount);

  const onSubmit = (values: FormValues) => {
    const discountCents = values.discount.trim() ? parseMoney(values.discount) : 0;
    const parsed = orderInputSchema.safeParse({
      customerId: values.customerId,
      items: values.items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity) })),
      discount: discountCents,
      notes: values.notes,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.') as 'customerId' | 'discount' | 'notes' | 'items' | `items.${number}.productId` | `items.${number}.quantity`;
        setError(path === 'items' ? 'items.0.productId' : path, { message: issue.message });
      }
      return;
    }
    if (parsed.data.discount > sub) {
      setError('discount', { message: 'O desconto não pode ser maior que o subtotal' });
      return;
    }
    create.mutate(parsed.data);
  };

  return (
    <>
      <Link to="/pedidos" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="size-4" /> Voltar para pedidos
      </Link>
      <PageHeader title="Novo pedido" description="O estoque só é baixado quando o pedido for confirmado." />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="p-5">
            <Field label="Cliente" error={errors.customerId?.message}>
              {(id) => (
                <Select id={id} error={errors.customerId?.message} {...register('customerId')}>
                  <option value="">Selecione o cliente</option>
                  {customers.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.city}/{c.state}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Itens</h2>
              <Button variant="secondary" size="sm" onClick={() => append({ productId: '', quantity: '1' })}>
                <Plus className="size-4" /> Adicionar item
              </Button>
            </div>

            <div className="space-y-3">
              {fields.map((field, index) => {
                const line = lines[index];
                const overStock = line?.product && line.quantity > line.product.stock;
                return (
                  <div key={field.id} className="grid grid-cols-[1fr_90px_auto] items-start gap-3 sm:grid-cols-[1fr_100px_120px_auto]">
                    <Field label={index === 0 ? 'Produto' : ''} error={errors.items?.[index]?.productId?.message}>
                      {(id) => (
                        <Select id={id} aria-label="Produto" error={errors.items?.[index]?.productId?.message} {...register(`items.${index}.productId`)}>
                          <option value="">Selecione</option>
                          {activeProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({formatMoney(p.price)}) · estoque {p.stock}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label={index === 0 ? 'Qtd.' : ''} error={errors.items?.[index]?.quantity?.message}>
                      {(id) => <Input id={id} aria-label="Quantidade" type="number" min={1} error={errors.items?.[index]?.quantity?.message} {...register(`items.${index}.quantity`)} />}
                    </Field>
                    <div className="hidden sm:block">
                      {index === 0 && <p className="mb-1.5 text-sm font-medium text-slate-700">Subtotal</p>}
                      <p className="flex h-10 items-center justify-end text-sm font-medium">{formatMoney((line?.unitPrice ?? 0) * (line?.quantity ?? 0))}</p>
                    </div>
                    <div>
                      {index === 0 && <p className="mb-1.5 text-sm">&nbsp;</p>}
                      <Button variant="ghost" className="h-10" onClick={() => remove(index)} disabled={fields.length === 1} aria-label="Remover item">
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    {overStock && (
                      <p className="col-span-full -mt-1 text-xs text-amber-700">
                        Atenção: só há {line.product!.stock} em estoque. O pedido pode ser criado, mas não poderá ser confirmado sem reposição.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <Field label="Observações" error={errors.notes?.message}>
              {(id) => <Textarea id={id} rows={3} placeholder="Ex.: entregar no período da tarde" error={errors.notes?.message} {...register('notes')} />}
            </Field>
          </Card>
        </div>

        <Card className="h-fit space-y-4 p-5 lg:sticky lg:top-6">
          <h2 className="font-semibold text-slate-900">Resumo</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium">{formatMoney(sub)}</dd>
            </div>
          </dl>
          <Field label="Desconto (R$)" error={errors.discount?.message}>
            {(id) => <Input id={id} inputMode="decimal" placeholder="0,00" error={errors.discount?.message} {...register('discount')} />}
          </Field>
          <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
            <span className="text-sm text-slate-500">Total</span>
            <span className="text-2xl font-semibold text-slate-900">{formatMoney(Math.max(0, total))}</span>
          </div>
          <Button type="submit" className="w-full" loading={create.isPending}>
            Criar pedido
          </Button>
        </Card>
      </form>
    </>
  );
}
