// Modo claro u oscuro. Se elige en el panel de audio, en la pantalla de inicio o abriendo la app con ?estilo=claro.
export type Style = 'claro' | 'oscuro';
const KEY = 'esdla-estilo';
/** 'pergamino' y 'clasico' son los nombres de la fase de prueba: siguen valiendo en móviles y enlaces antiguos. */
const read = (v: string | null): Style | null => (v === 'claro' || v === 'pergamino' ? 'claro' : v === 'oscuro' || v === 'clasico' ? 'oscuro' : null);

let current: Style = 'oscuro';
export const getStyle = () => current;

export function setStyle(s: Style) {
  current = s;
  try { localStorage.setItem(KEY, s); } catch { /* */ }
  document.documentElement.dataset.estilo = s;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', s === 'claro' ? '#3a1011' : '#1f0909');
}

export function initStyle() {
  const url = new URLSearchParams(location.search).get('estilo');
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* */ }
  setStyle(read(url) ?? read(saved) ?? 'oscuro');
  // Se quita de la dirección para que al recargar mande lo último que se haya elegido en la app
  if (url) history.replaceState(null, '', location.pathname);
}
