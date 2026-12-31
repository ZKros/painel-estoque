import { parseMoney, productInputSchema, type Product, type ProductInput } from '@painel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { applyZodErrors, centsToInput } from '@/lib/forms';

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

export function ProductForm({ product, categories, onClose }: { product: Product | null; categories: string[]; onClose: () => void }) {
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
