import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './pergamino.css';
import { initStyle } from './theme';
import { initClicks } from './sound';
import { blockPullToRefresh } from './noRefresh';

blockPullToRefresh();
initClicks();
initStyle();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Funciona sin conexión una vez instalada (solo en la versión compilada)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {}));
}
// Pide al navegador que no borre los datos guardados (partidas e historial) para liberar espacio
void navigator.storage?.persist?.().catch(() => {});
