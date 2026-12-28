import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Dev allows Vite's inline HMR preamble + websocket; production stays strict.
const DEV_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' blob: https:",
  "worker-src blob: https://unpkg.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' ws://localhost:5173 http://localhost:5173",
].join('; ');

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self' blob:",
  "worker-src blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  let isDev = false;

  return {
    name: 'content-security-policy',
    configResolved(config) {
      isDev = config.command === 'serve';
    },
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: isDev ? DEV_CSP : PROD_CSP,
          },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  // Relative asset paths so the production build works when loaded over file://
  base: './',
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  server: {
    // Fail loudly if 5173 is taken, because main.ts loads this exact port
    strictPort: true,
  },
  build: {
    outDir: 'dist',
  },
  optimizeDeps: {
    exclude: ['pdf.js'],
  },
});