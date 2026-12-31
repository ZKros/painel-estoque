import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@painel/shared';
import { BarChart3, Info } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { isDemo } from '@/api';
import { DEMO_CREDENTIALS } from '@/api/demo/demo-client';
import { useAuth } from '@/auth/auth';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: isDemo ? DEMO_CREDENTIALS : { email: '', password: '' },
  });

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (values: LoginInput) => {
    setError(null);
    try {
      await login(values);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar');
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-lg bg-brand-600">
            <BarChart3 className="size-5" aria-hidden />
          </div>
          <span className="font-semibold">Gestão de Pedidos</span>
        </div>
        <div>
          <h2 className="text-3xl leading-tight font-semibold">
            Pedidos, estoque e relatórios
            <br />
            em um só lugar.
          </h2>
          <p className="mt-4 max-w-md text-slate-400">
            Acompanhe as vendas em tempo real, controle o estoque com alertas de reposição e exporte relatórios em Excel, CSV e PDF.
          </p>
        </div>
        <p className="text-sm text-slate-500">Projeto de portfólio · React, TypeScript e NestJS</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm space-y-5" noValidate>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Entrar</h1>
            <p className="mt-1 text-sm text-slate-500">Acesse o painel com seu e-mail e senha.</p>
          </div>

          {isDemo && (
            <div className="flex gap-2 rounded-lg border border-brand-100 bg-brand-50 p-3 text-sm text-brand-700">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                Demonstração: os dados de acesso já estão preenchidos (<strong>{DEMO_CREDENTIALS.email}</strong> /{' '}
                <strong>{DEMO_CREDENTIALS.password}</strong>).
              </p>
            </div>
          )}

          <Field label="E-mail" error={errors.email?.message}>
            {(id) => <Input id={id} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />}
          </Field>
          <Field label="Senha" error={errors.password?.message}>
            {(id) => <Input id={id} type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />}
          </Field>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" loading={isSubmitting} className="w-full">
            Entrar
          </Button>
        </form>
      </div>
    </div>
  );
}
