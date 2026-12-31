import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, Navigate, RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { ApiError } from '@/api';
import { AuthProvider, RequireAuth } from '@/auth/auth';
import { AppLayout } from '@/components/layout';
import { LoginPage } from '@/pages/login';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Não insiste em erros do cliente (validação, sessão expirada, não encontrado).
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

// HashRouter: as rotas funcionam no GitHub Pages sem configuração de servidor.
const router = createHashRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          // Cada tela é carregada só quando acessada (code splitting por rota).
          { index: true, lazy: () => import('@/pages/dashboard').then((m) => ({ Component: m.DashboardPage })) },
          { path: 'pedidos', lazy: () => import('@/pages/orders').then((m) => ({ Component: m.OrdersPage })) },
          { path: 'pedidos/novo', lazy: () => import('@/pages/order-new').then((m) => ({ Component: m.OrderNewPage })) },
          { path: 'pedidos/:id', lazy: () => import('@/pages/order-detail').then((m) => ({ Component: m.OrderDetailPage })) },
          { path: 'produtos', lazy: () => import('@/pages/products').then((m) => ({ Component: m.ProductsPage })) },
          { path: 'clientes', lazy: () => import('@/pages/customers').then((m) => ({ Component: m.CustomersPage })) },
          { path: 'relatorios', lazy: () => import('@/pages/reports').then((m) => ({ Component: m.ReportsPage })) },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  </StrictMode>,
);
