import { clsx } from 'clsx';
import { BarChart3, Boxes, FileSpreadsheet, LayoutDashboard, LogOut, Menu, RotateCcw, ShoppingCart, Users, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { isDemo } from '@/api';
import { resetDemoData } from '@/api/demo/demo-client';
import { useAuth } from '@/auth/auth';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pedidos', label: 'Pedidos', icon: ShoppingCart },
  { to: '/produtos', label: 'Produtos', icon: Boxes },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/relatorios', label: 'Relatórios', icon: FileSpreadsheet },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const handleReset = () => {
    resetDemoData();
    queryClient.invalidateQueries();
    toast.success('Dados da demonstração restaurados');
  };

  const sidebar = (
    <nav className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex h-16 items-center gap-2.5 px-5 text-white">
        <div className="grid size-8 place-items-center rounded-lg bg-brand-600">
          <BarChart3 className="size-4.5" aria-hidden />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold">Gestão de Pedidos</p>
          <p className="text-xs text-slate-400">Loja Exemplo</p>
        </div>
      </div>

      <ul className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60 hover:text-white',
                )
              }
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className="space-y-1 border-t border-slate-800 p-3">
        {isDemo && (
          <button
            type="button"
            onClick={handleReset}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800/60 hover:text-white"
          >
            <RotateCcw className="size-4.5" aria-hidden />
            Restaurar dados da demo
          </button>
        )}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button type="button" onClick={logout} className="rounded-md p-1.5 hover:bg-slate-800 hover:text-white" aria-label="Sair" title="Sair">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">{sidebar}</aside>
          <button type="button" onClick={() => setOpen(false)} className="absolute top-4 left-66 rounded-md p-1 text-white" aria-label="Fechar menu">
            <X className="size-6" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Abrir menu">
          <Menu className="size-5" />
        </button>
        <span className="font-semibold text-slate-900">Gestão de Pedidos</span>
      </header>

      {isDemo && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800 sm:text-sm">
          Modo demonstração: os dados são fictícios e ficam salvos só neste navegador.
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
