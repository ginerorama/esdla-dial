// Un único sonido para todos los botones: un toque corto y seco, generado al momento (sin archivos).

const MUTE_KEY = 'esdla-amenaza-silencio';
const VOL_KEY = 'esdla-efectos-volumen';
let ctx: AudioContext | null = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';
let volume = Math.max(0, Math.min(100, Number(localStorage.getItem(VOL_KEY) ?? 100) || 0));

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch { /* */ }
}
export const getSfxVolume = () => volume;
export function setSfxVolume(v: number) {
  volume = Math.max(0, Math.min(100, Math.round(v)));
  try { localStorage.setItem(VOL_KEY, String(volume)); } catch { /* */ }
}

export function click() {
  if (muted || !volume) return;
  try {
    ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1150, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.035);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3 * volume / 100, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.05);
  } catch { /* sin audio */ }
}

/** Todos los botones suenan igual. Quedan fuera el menú de abajo (sin sonido) y los − / +, que suenan en cada paso. */
export function initClicks() {
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest?.('button, .link-btn');
    if (b && !b.closest('.tabs') && !b.hasAttribute('data-paso')) click();
  }, true);
}
