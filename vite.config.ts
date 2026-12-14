import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: así la carpeta dist/ funciona servida desde cualquier ruta (GitHub Pages, Netlify, etc.)
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    proxy: {
      // Melodice no permite peticiones directas desde el navegador (CORS): pasamos por el servidor local.
      // En Netlify hace lo mismo la regla de public/_redirects.
      '/melodice': {
        target: 'https://melodice.org',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/melodice/, ''),
      },
    },
  },
});
