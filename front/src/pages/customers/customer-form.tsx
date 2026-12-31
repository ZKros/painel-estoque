import { customerInputSchema, type Customer, type CustomerInput } from '@painel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { api } from '@/api';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { applyZodErrors } from '@/lib/forms';

export function CustomerForm({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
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
