// Efectos de sonido. Si existe una grabación en public/sfx/<nombre>.mp3 (o .m4a / .wav / .ogg) se usa esa;
// si no, se sintetiza con Web Audio. Así se pueden ir cambiando los sonidos uno a uno sin tocar el código.

const MUTE_KEY = 'esdla-amenaza-silencio';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';

export const isMuted = () => muted;

// Volumen de los efectos (0–100), se recuerda en el móvil
const VOL_KEY = 'esdla-efectos-volumen';
let volume = Math.max(0, Math.min(100, Number(localStorage.getItem(VOL_KEY) ?? 100) || 0));
const BASE_GAIN = 0.55;
export const getSfxVolume = () => volume;
export function setSfxVolume(v: number) {
  volume = Math.max(0, Math.min(100, Math.round(v)));
  if (master) master.gain.value = BASE_GAIN * volume / 100;
  try { localStorage.setItem(VOL_KEY, String(volume)); } catch { /* */ }
}
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch { /* */ }
}

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = BASE_GAIN * volume / 100;
      master.connect(ctx.destination);
      preload(ctx);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

interface Tone { f: number; f2?: number; type?: OscillatorType; dur: number; vol?: number; at?: number; attack?: number; lp?: number; vib?: number }

/** Una nota con envolvente rápida; f2 desliza la frecuencia hasta ese valor. */
function tone(c: AudioContext, { f, f2, type = 'sine', dur, vol = 0.3, at = 0, attack = 0.005, lp, vib }: Tone) {
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (vib) { // vibrato suave (cuernos)
    const l = c.createOscillator(); const lg = c.createGain();
    l.frequency.value = 5.5; lg.gain.value = vib;
    l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.02);
  }
  if (lp) { // filtro paso bajo: suena más cálido y menos «electrónico»
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; fl.Q.value = 0.8;
    o.connect(fl).connect(g);
  } else o.connect(g);
  g.connect(master!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Ruido filtrado (golpes, soplidos). */
interface Noise { dur: number; vol?: number; at?: number; freq?: number; q?: number; type?: BiquadFilterType }
function noise(c: AudioContext, { dur, vol = 0.2, at = 0, freq = 1200, q = 1, type = 'bandpass' }: Noise) {
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = buf;
  const fl = c.createBiquadFilter();
  fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(master!);
  s.start(t);
}

export type Sfx = 'tap' | 'minus' | 'tab' | 'undo' | 'success' | 'fail' | 'tie' | 'round' | 'stage' | 'open' | 'start' | 'eliminated';

const SFX: Record<Sfx, (c: AudioContext) => void> = {
  // Toques de interfaz
  tap: (c) => tone(c, { f: 900, f2: 700, type: 'triangle', dur: 0.05, vol: 0.15 }),
  tab: (c) => { noise(c, { dur: 0.06, vol: 0.08, freq: 3000 }); tone(c, { f: 620, type: 'triangle', dur: 0.07, vol: 0.12 }); },
  minus: (c) => tone(c, { f: 660, f2: 495, type: 'triangle', dur: 0.07, vol: 0.18 }),
  open: (c) => noise(c, { dur: 0.18, vol: 0.12, freq: 900, q: 0.7 }),
  undo: (c) => { noise(c, { dur: 0.22, vol: 0.12, freq: 700, q: 0.6, type: 'lowpass' }); tone(c, { f: 500, f2: 300, type: 'sine', dur: 0.18, vol: 0.12 }); },
  // Resolución de la misión
  success: (c) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, { f, type: 'triangle', dur: 0.9 - i * 0.1, vol: 0.2, at: 0.55 + i * 0.09, attack: 0.01 }));
    noise(c, { dur: 0.5, vol: 0.18, freq: 400, q: 0.5, type: 'lowpass' });
  },
  fail: (c) => {
    noise(c, { dur: 0.6, vol: 0.25, freq: 300, q: 0.5, type: 'lowpass' });
    tone(c, { f: 110, f2: 55, type: 'sawtooth', dur: 1.4, vol: 0.22, at: 0.5, attack: 0.02 });
    tone(c, { f: 116.5, f2: 58, type: 'sawtooth', dur: 1.4, vol: 0.18, at: 0.5, attack: 0.02 });
  },
  tie: (c) => { noise(c, { dur: 0.5, vol: 0.18, freq: 400, q: 0.5, type: 'lowpass' }); tone(c, { f: 392, type: 'sine', dur: 0.8, vol: 0.18, at: 0.6 }); },
  // Fin de ronda: campana grave
  round: (c) => {
    [[196, 0.28], [392.4, 0.12], [588, 0.08], [983, 0.05]].forEach(([f, v]) => tone(c, { f, type: 'sine', dur: 2.2, vol: v, attack: 0.004 }));
    noise(c, { dur: 0.08, vol: 0.15, freq: 2500, q: 2 });
  },
  stage: (c) => [587.33, 739.99, 880, 1174.66].forEach((f, i) => tone(c, { f, type: 'triangle', dur: 0.6, vol: 0.18, at: i * 0.08 })),
  start: (c) => [293.66, 440, 587.33].forEach((f, i) => tone(c, { f, type: 'triangle', dur: 1.2, vol: 0.18, at: i * 0.15, attack: 0.02 })),
  eliminated: (c) => [220, 207.65, 196, 185].forEach((f, i) => tone(c, { f, type: 'sawtooth', dur: 0.5, vol: 0.15, at: i * 0.25 })),
};

// ---------------------------------------------------------------- Sonidos temáticos de cada valor
export type Stat = 'will' | 'threat' | 'quest' | 'prog';

const STAT: Record<Exclude<Stat, 'will'>, (c: AudioContext, up: boolean, v: number) => void> = {
  // Amenaza: tambor de guerra de Mordor y un acorde disonante que baja cuanto más amenaza hay
  threat: (c, up, v) => {
    const root = 110 * 2 ** (-Math.min(Math.max(v, 0), 50) / 60); // de La2 hacia abajo
    if (up) {
      tone(c, { f: 95, f2: 42, type: 'sine', dur: 0.32, vol: 0.55, attack: 0.002 });  // tambor
      noise(c, { dur: 0.12, vol: 0.35, freq: 180, q: 0.7, type: 'lowpass' });
      tone(c, { f: root, type: 'sawtooth', dur: 0.55, vol: 0.12, attack: 0.02, lp: 520 });
      tone(c, { f: root * Math.SQRT2, type: 'sawtooth', dur: 0.55, vol: 0.08, attack: 0.03, lp: 520 }); // tritono
      noise(c, { dur: 0.35, vol: 0.05, freq: 3200, q: 6, at: 0.03 });                    // susurro
    } else {
      tone(c, { f: 80, f2: 50, type: 'sine', dur: 0.2, vol: 0.3, attack: 0.002 });
      noise(c, { dur: 0.3, vol: 0.06, freq: 900, q: 0.8, type: 'highpass' });
      tone(c, { f: root * 2, f2: root * 3, type: 'triangle', dur: 0.25, vol: 0.06, attack: 0.02 });
    }
  },
  // Puntos de misión: pergamino que se despliega y un toque de pluma
  quest: (c, up) => {
    for (let i = 0; i < 5; i++) noise(c, { dur: 0.035, vol: 0.13 - i * 0.015, freq: 2200 + Math.random() * 2500, q: 2.5, at: i * 0.028 });
    noise(c, { dur: 0.2, vol: 0.05, freq: 1500, q: 0.6 });
    tone(c, { f: up ? 1318.5 : 987.8, type: 'sine', dur: 0.18, vol: 0.06, at: 0.1 });
  },
  // Progreso: pisadas sobre la grava del camino
  prog: (c, up) => {
    const steps = up ? [0, 0.17] : [0];
    steps.forEach((at, i) => {
      tone(c, { f: 120 - i * 15, f2: 70, type: 'sine', dur: 0.09, vol: 0.3, at, attack: 0.002 });
      noise(c, { dur: 0.1, vol: 0.18, freq: 1600 + i * 400, q: 0.9, at });
      noise(c, { dur: 0.06, vol: 0.08, freq: 4200, q: 2, at: at + 0.02 });
    });
  },
};

/** Sonido de subir o bajar uno de los valores; v es el valor nuevo. */
// ---------------------------------------------------------------- Grabaciones (public/sfx)
/** Nombre del archivo de cada sonido, sin extensión. */
const FILES = {
'amenaza-mas': 1, 'amenaza-menos': 1,
  'mision-mas': 1, 'mision-menos': 1, 'progreso-mas': 1, 'progreso-menos': 1,
  exito: 1, fracaso: 1, empate: 1, 'fin-ronda': 1, etapa: 1, inicio: 1, eliminado: 1,
  toque: 1, pestana: 1, deshacer: 1, abrir: 1, quitar: 1,
} as const;
type FileName = keyof typeof FILES;
const EXT = ['m4a', 'mp3', 'wav', 'ogg'];
const buffers = new Map<FileName, AudioBuffer>();

/** Los archivos se descargan nada más abrir la app (sin AudioContext, que en el móvil exige un toque). */
const raw = new Map<FileName, Promise<ArrayBuffer | null>>();
async function fetchOne(name: FileName): Promise<ArrayBuffer | null> {
  for (const ext of EXT) {
    try {
      const r = await fetch(`./sfx/${name}.${ext}`);
      if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) continue;
      return await r.arrayBuffer();
    } catch { /* se prueba la siguiente extensión */ }
  }
  return null;
}
/** Nombres que tienen grabación (aunque aún no esté decodificada): no se sustituyen por el sintético. */
const hasFile = new Set<FileName>();
for (const n of Object.keys(FILES) as FileName[]) raw.set(n, fetchOne(n).then((b) => { if (b) hasFile.add(n); return b; }));
function preload(c: AudioContext) {
  for (const [n, p] of raw) void p.then(async (b) => {
    if (!b) return;
    try { buffers.set(n, await c.decodeAudioData(b)); } catch { hasFile.delete(n); }
  });
}

/** Reproduce la grabación si está cargada; rate cambia el tono (1 = original). */
// Ajuste de cada grabación, medido como se oye en el altavoz de un móvil (que casi no da graves):
// primero los tambores de amenaza, algo por debajo los avisos, luego misión y progreso, y al fondo los toques.
const LEVEL: Partial<Record<FileName, number>> = {
  'amenaza-mas': 0.75, 'amenaza-menos': 0.8,
  exito: 0.38, fracaso: 0.4, 'fin-ronda': 0.97, eliminado: 1.19, etapa: 0.46, inicio: 1, empate: 2,
  'mision-mas': 0.8, 'mision-menos': 1.7, 'progreso-mas': 0.58, 'progreso-menos': 0.85,
  abrir: 0.66, deshacer: 1.5, quitar: 1, toque: 3, pestana: 1,
};

function sample(name: FileName, rate = 1, vol = 1): boolean {
  const b = buffers.get(name);
  if (!b || !ctx || !master) return hasFile.has(name);
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = vol * (LEVEL[name] ?? 1);
  src.connect(g).connect(master);
  src.start();
  return true;
}

const STAT_FILE: Record<Exclude<Stat, 'will'>, [FileName, FileName]> = {
  threat: ['amenaza-mas', 'amenaza-menos'],
  quest: ['mision-mas', 'mision-menos'], prog: ['progreso-mas', 'progreso-menos'],
};
const SFX_FILE: Record<Sfx, FileName> = {
  tap: 'toque', minus: 'quitar', tab: 'pestana', open: 'abrir', undo: 'deshacer',
  success: 'exito', fail: 'fracaso', tie: 'empate', round: 'fin-ronda', stage: 'etapa', start: 'inicio', eliminated: 'eliminado',
};

export function playStat(kind: Stat, up: boolean, v: number) {
  if (kind === 'will') return; // la voluntad no suena
  const c = ac();
  if (!c) return;
  // Con grabación: la amenaza se vuelve más grave cuanto más alta
  const rate = kind === 'threat' ? 2 ** (-Math.min(Math.max(v, 0), 50) / 150) : 1;
  if (sample(STAT_FILE[kind][up ? 0 : 1], rate)) return;
  try { STAT[kind](c, up, v); } catch { /* */ }
}

export function play(s: Sfx) {
  const c = ac();
  if (!c || sample(SFX_FILE[s])) return;
  try { SFX[s](c); } catch { /* */ }
}
