// Música de Melodice.org: listas de YouTube por juego de mesa, reproducidas con el reproductor oficial de YouTube.
import { useSyncExternalStore } from 'react';
import LOTR from './data/lotr-lcg-playlist.json';

export interface Song { id: string; title: string }
export interface Playlist { slug: string; name: string; songs: Song[] }
export interface GameHit { id: string; label: string }

export const DEFAULT_PLAYLIST: Playlist = clean(LOTR as Playlist);
/** Algunos títulos vienen con entidades HTML («&amp;»). */
function clean(p: Playlist): Playlist { return { ...p, songs: p.songs.map((x) => ({ ...x, title: decodeHtml(x.title) })) }; }
const BASE = './melodice'; // intermediario (servidor de pruebas o regla de Netlify)

// ---------------------------------------------------------------- Melodice
export async function searchGames(term: string): Promise<GameHit[]> {
  const r = await fetch(`${BASE}/api/autocomplete/?term=${encodeURIComponent(term)}`, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  if (!r.ok) throw new Error('sin conexión con Melodice');
  const j = await r.json();
  if (!Array.isArray(j)) return [];
  return j.map((x: { id: string; label: string }) => ({ id: x.id, label: x.label }));
}

export async function loadPlaylist(slug: string): Promise<Playlist> {
  const r = await fetch(`${BASE}/playlist/${encodeURIComponent(slug)}/`);
  if (!r.ok) throw new Error('sin conexión con Melodice');
  const html = await r.text();
  const i = html.indexOf('songs = [');
  if (i < 0) throw new Error('Melodice no ha devuelto la lista');
  const block = html.slice(i, html.indexOf('];', i));
  const songs: Song[] = [];
  const re = /'eid':\s*'([^']+)',\s*'title':\s*'((?:[^'\\]|\\.)*)'/g;
  for (let m; (m = re.exec(block)); ) songs.push({ id: m[1], title: unescapeJs(m[2]) });
  const name = decodeHtml(/<h1[^>]*>([^<]*)/.exec(html)?.[1]?.trim() ?? slug);
  return { slug, name, songs };
}

function unescapeJs(s: string) {
  return decodeHtml(s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1'));
}
function decodeHtml(s: string) {
  const t = document.createElement('textarea');
  t.innerHTML = s;
  return t.value;
}

// ---------------------------------------------------------------- Estado (se recuerda entre sesiones)
export interface MusicState {
  playlist: Playlist;
  index: number;      // pista seleccionada (-1 = ninguna)
  playing: boolean;
  started: boolean;   // ya se ha creado el reproductor
  shuffle: boolean;
  error: string | null;
  failed: Record<string, number>; // vídeos que YouTube no deja reproducir aquí (código de error)
  loading: boolean; // esperando a que YouTube empiece (a veces pone antes un anuncio)
  ad: boolean;      // lleva un rato sin empezar: casi siempre es un anuncio de YouTube
}
const KEY = 'esdla-amenaza-musica-v1';
/** Las marcas antiguas (sin código de error) se descartan: marcaban también fallos pasajeros. */
function onlyCodes(f: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (f && typeof f === 'object') for (const [k, v] of Object.entries(f)) if (typeof v === 'number') out[k] = v;
  return out;
}
function initial(): MusicState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s?.playlist?.songs?.length) return { playlist: clean(s.playlist), ad: false, index: s.index ?? -1, shuffle: !!s.shuffle, playing: false, started: false, error: null, failed: onlyCodes(s.failed), loading: false };
  } catch { /* */ }
  return { playlist: DEFAULT_PLAYLIST, ad: false, index: -1, playing: false, started: false, shuffle: false, error: null, failed: {}, loading: false };
}
let state = initial();
const subs = new Set<() => void>();
let adTimer = 0;
function set(p: Partial<MusicState>) {
  if (p.loading === true) { clearTimeout(adTimer); p.ad = false; adTimer = window.setTimeout(() => { if (state.loading) set({ ad: true }); }, 2500); }
  if (p.loading === false) { clearTimeout(adTimer); p.ad = false; }
  state = { ...state, ...p };
  try { localStorage.setItem(KEY, JSON.stringify({ playlist: state.playlist, index: state.index, shuffle: state.shuffle, failed: state.failed })); } catch { /* */ }
  subs.forEach((f) => f());
}
export function useMusic() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}

// ---------------------------------------------------------------- Reproductor de YouTube
interface YTPlayer {
  loadVideoById(id: string): void; setVolume(v: number): void; playVideo(): void; pauseVideo(): void; destroy(): void;
}
declare global {
  interface Window { YT?: { Player: new (el: HTMLElement, o: object) => YTPlayer; PlayerState: Record<string, number> }; onYouTubeIframeAPIReady?: () => void }
}

let player: YTPlayer | null = null;

// Volumen de la música (0–100), se recuerda en el móvil
const VOL_KEY = 'esdla-musica-volumen';
let musicVolume = Math.max(0, Math.min(100, Number(localStorage.getItem(VOL_KEY) ?? 80) || 0));
export const getMusicVolume = () => musicVolume;
export function setMusicVolume(v: number) {
  musicVolume = Math.max(0, Math.min(100, Math.round(v)));
  player?.setVolume(musicVolume);
  try { localStorage.setItem(VOL_KEY, String(musicVolume)); } catch { /* */ }
}
let ready: Promise<YTPlayer> | null = null;
let host: HTMLElement | null = null;

/** El contenedor fijo donde vive el reproductor (lo crea App una sola vez). */
export function setPlayerHost(el: HTMLElement | null) { host = el; }

function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise((res, rej) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => rej(new Error('No se puede cargar YouTube (¿sin conexión?)'));
    document.head.append(s);
  });
}

function getPlayer(firstId: string): Promise<YTPlayer> {
  if (ready) return ready;
  ready = loadApi().then(() => new Promise<YTPlayer>((res) => {
    const div = document.createElement('div');
    host!.append(div);
    const p = new window.YT!.Player(div, {
      host: 'https://www.youtube-nocookie.com', // modo de privacidad mejorada (sin cookies de seguimiento)
      width: '100%', height: '100%', videoId: firstId,
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 1 },
      events: {
        onReady: () => { player = p; p.setVolume(musicVolume); p.playVideo(); res(p); },
        onStateChange: (e: { data: number }) => {
          if (e.data === 1) {
            const id = state.playlist.songs[state.index]?.id;
            const failed = { ...state.failed };
            if (id) delete failed[id]; // ahora sí se puede
            set({ playing: true, loading: false, error: null, failed });
          }
          else if (e.data === 2) set({ playing: false, loading: false });
          else if (e.data === 0) step(1);
        },
        // Vídeo borrado o que no se puede insertar: se salta al siguiente
        // Vídeo que no se puede reproducir aquí: se marca y se salta enseguida, en la misma dirección
        // 100: vídeo borrado · 101/150: el propietario no deja insertarlo. Esos se marcan y se saltan.
        // Otros errores (2, 5…) suelen ser pasajeros: se avisa sin marcar la pista.
        onError: (e: { data: number }) => {
          const id = state.playlist.songs[state.index]?.id;
          if ([100, 101, 150].includes(e.data)) {
            if (id) set({ failed: { ...state.failed, [id]: e.data }, loading: false });
            setTimeout(() => step(lastDir), 150);
          } else set({ loading: false, playing: false, error: `YouTube no ha podido reproducir esta pista (código ${e.data}). Pulsa ▶ para reintentar.` });
        },
      },
    });
  }));
  ready.catch((e) => { ready = null; set({ error: String(e.message ?? e), playing: false }); });
  return ready;
}

export async function playIndex(i: number) {
  const songs = state.playlist.songs;
  if (!songs.length) return;
  const idx = ((i % songs.length) + songs.length) % songs.length;
  set({ index: idx, started: true, error: null, loading: true });
  const id = songs[idx].id;
  if (player) { player.loadVideoById(id); return; }
  await getPlayer(id);
}

export function toggle() {
  if (!player) { void playIndex(state.index < 0 ? 0 : state.index); return; }
  if (state.playing) player.pauseVideo(); else player.playVideo();
}

let lastDir = 1;
/** Avanza (dir = 1) o retrocede (dir = -1) saltando las pistas que ya sabemos que fallan. */
function step(dir: 1 | -1 | number) {
  lastDir = dir < 0 ? -1 : 1;
  const songs = state.playlist.songs, n = songs.length;
  if (!n) return;
  const ok = (k: number) => !state.failed[songs[k].id];
  if (!songs.some((_, k) => ok(k))) { set({ error: 'Ninguna pista de esta lista se puede reproducir aquí.', playing: false }); return; }
  let k = state.index;
  if (state.shuffle && dir > 0 && n > 1) {
    const cands = songs.map((_, j) => j).filter((j) => j !== state.index && ok(j));
    k = cands.length ? cands[Math.floor(Math.random() * cands.length)] : state.index;
  } else {
    do { k = (((k + lastDir) % n) + n) % n; } while (!ok(k) && k !== state.index);
  }
  void playIndex(k);
}
export const next = () => step(1);
export const prev = () => step(-1);
export const toggleShuffle = () => set({ shuffle: !state.shuffle });

/** Cambia de lista; si había música sonando, sigue con la primera pista de la nueva. */
export function choosePlaylist(p: Playlist) {
  const wasPlaying = state.playing;
  set({ playlist: p, index: -1 });
  if (wasPlaying && p.songs.length) void playIndex(0);
}
