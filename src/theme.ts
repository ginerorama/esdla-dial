// Estilo de la app: el clásico (por defecto) o «pergamino», una versión de prueba.
// Se elige en el panel de audio, en la pantalla de inicio o abriendo la app con ?estilo=pergamino.
export type Style = 'clasico' | 'pergamino';
const KEY = 'esdla-estilo';
const FONTS = 'https://fonts.googleapis.com/css2?family=Milonga&family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap';

let current: Style = 'clasico';
export const getStyle = () => current;

export function setStyle(s: Style) {
  current = s;
  try { localStorage.setItem(KEY, s); } catch { /* */ }
  document.documentElement.dataset.estilo = s;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', s === 'pergamino' ? '#3a1011' : '#0b0a08');
  if (s === 'pergamino' && !document.getElementById('fuentes-pergamino')) {
    document.head.append(Object.assign(document.createElement('link'), { id: 'fuentes-pergamino', rel: 'stylesheet', href: FONTS }));
  }
}

export function initStyle() {
  const valid = (v: string | null): v is Style => v === 'clasico' || v === 'pergamino';
  const url = new URLSearchParams(location.search).get('estilo');
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* */ }
  setStyle(valid(url) ? url : valid(saved) ? saved : 'clasico');
  // Se quita de la dirección para que al recargar mande lo último que se haya elegido en la app
  if (url) history.replaceState(null, '', location.pathname);
}
