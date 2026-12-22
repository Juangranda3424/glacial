import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const AUTH_SERVICE = env.VITE_AUTH_PROXY_TARGET || 'http://localhost:3001';
  const INVENTORY_SERVICE = env.VITE_INVENTORY_PROXY_TARGET || 'http://localhost:3002';
  const COMMERCIAL_SERVICE = env.VITE_COMMERCIAL_PROXY_TARGET || 'http://localhost:3003';

  // Cada prefijo se enruta al microservicio dueño de esas rutas.
  // El proxy mantiene todo en el mismo origen, requisito para la cookie
  // httpOnly de refresh (path: /api/auth).
  const proxy = {
    '/api/auth': { target: AUTH_SERVICE, changeOrigin: true },
    '/api/users': { target: AUTH_SERVICE, changeOrigin: true },
    '/api/roles': { target: AUTH_SERVICE, changeOrigin: true },
    '/api/personas': { target: AUTH_SERVICE, changeOrigin: true },
    '/api/categories': { target: INVENTORY_SERVICE, changeOrigin: true },
    '/api/products': { target: INVENTORY_SERVICE, changeOrigin: true },
    '/api/movements': { target: INVENTORY_SERVICE, changeOrigin: true },
    '/api/kardex': { target: INVENTORY_SERVICE, changeOrigin: true },
    '/api/pedidos': { target: COMMERCIAL_SERVICE, changeOrigin: true },
    '/api/proveedores': { target: COMMERCIAL_SERVICE, changeOrigin: true },
    '/api/perfiles-consumo': { target: COMMERCIAL_SERVICE, changeOrigin: true },
    '/api/solicitudes-reabastecimiento': { target: COMMERCIAL_SERVICE, changeOrigin: true },
    '/api/notificaciones': { target: COMMERCIAL_SERVICE, changeOrigin: true },
  };

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      proxy,
    },
    preview: {
      port: 4173,
      proxy,
    },
  };
});
