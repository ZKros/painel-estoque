import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Content Security Policy no build: só scripts do próprio site, e conexões só com a própria origem
 * e com a API configurada. Vai como <meta> porque o GitHub Pages não permite cabeçalhos próprios
 * (num servidor seu, prefira o cabeçalho, que também aceita frame-ancestors).
 * Não entra no `vite dev`, que depende de scripts inline para o hot reload.
 */
function csp(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd());
  const api = env.VITE_DATA_SOURCE === 'api' ? new URL(env.VITE_API_URL || 'http://localhost:3000/api').origin : '';
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    // 'unsafe-inline' só para estilos: os gráficos (recharts) e as notificações (sonner) usam estilo inline.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `connect-src 'self'${api ? ` ${api}` : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig(({ mode }) => ({
  // Caminhos relativos: o build funciona em qualquer subpasta (ex.: GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss(), csp(mode)],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5173 },
  build: {
    chunkSizeWarningLimit: 1200,
  },
}));
