import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/** Escribe en dist/sw.js la lista de archivos a guardar en el móvil y una versión que cambia con cada compilación. */
function precache(): Plugin {
  return {
    name: 'esdla-precache',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist');
      const files: string[] = [];
      const walk = (d: string) => {
        for (const f of fs.readdirSync(d)) {
          const p = path.join(d, f);
          if (fs.statSync(p).isDirectory()) walk(p);
          else files.push(path.relative(dist, p).split(path.sep).join('/'));
        }
      };
      walk(dist);
      const list = ['./', ...files.filter((f) => !/^(sw\.js|_redirects|\.nojekyll)$|\.txt$/.test(f)).map((f) => './' + f)];
      const hash = crypto.createHash('sha1');
      for (const f of files) hash.update(f).update(fs.readFileSync(path.join(dist, f)));
      const sw = path.join(dist, 'sw.js');
      const src = fs.readFileSync(sw, 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 10));
      fs.writeFileSync(sw, `self.__PRECACHE = ${JSON.stringify(list)};\n` + src);
    },
  };
}

// base relativa: así la carpeta dist/ funciona servida desde cualquier ruta (GitHub Pages, Netlify, etc.)
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) },
  plugins: [react(), precache()],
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
