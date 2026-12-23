import { useState } from 'react';
import { buzz } from './ui';

declare const __BUILD__: string; // fecha de compilación (vite.config.ts)

/** Espera a que el service worker nuevo termine de descargar la app (como mucho 20 s). */
function whenReady(sw: ServiceWorker): Promise<void> {
  return new Promise((res) => {
    const t = setTimeout(res, 20000);
    const check = () => { if (sw.state === 'activated' || sw.state === 'redundant') { clearTimeout(t); res(); } };
    sw.addEventListener('statechange', check);
    check();
  });
}

/** Versión instalada y botón para traer la última. La partida está guardada: recargar no la pierde. */
export function UpdateApp() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = async () => {
    buzz(); setBusy(true); setMsg('Buscando…');
    try {
      const html = await fetch(`./index.html?v=${Date.now()}`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(); return r.text(); });
      const live = /assets\/index-[^"]+\.js/.exec(html)?.[0];
      if (!live) throw new Error();
      if ([...document.scripts].some((s) => s.src.endsWith(live))) { setMsg('Ya tienes la última versión.'); setBusy(false); return; }
      setMsg('Descargando la versión nueva…');
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.update();
        const sw = reg.installing ?? reg.waiting;
        if (sw) await whenReady(sw);
      }
      location.reload();
    } catch { setMsg('No se ha podido comprobar. ¿Tienes conexión?'); setBusy(false); }
  };
  return (
    <div className="update-app">
      <small>Versión: {__BUILD__}</small>
      <button onClick={() => void update()} disabled={busy}>Buscar actualización</button>
      {msg && <small role="status">{msg}</small>}
    </div>
  );
}
