import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_PLAYLIST, choosePlaylist, getMusicVolume, setMusicVolume, loadPlaylist, next, playIndex, prev, searchGames, setPlayerHost, toggle, toggleShuffle, useMusic,
  type GameHit,
} from './music';
import { Volume, buzz } from './ui';

// ---------------------------------------------------------------- El reproductor sigue al «hueco» visible
// El iframe de YouTube no se puede mover en el DOM sin recargarse, así que vive en una capa fija
// y se coloca encima del hueco que esté a la vista: el grande de la pestaña o el pequeño de la barra.
let slot: HTMLElement | null = null;

export function PlayerSlot({ className }: { className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    slot = el;
    return () => { if (slot === el) slot = null; };
  }, []);
  return <div ref={ref} className={`player-slot ${className}`} />;
}

export function PlayerHost() {
  const ref = useRef<HTMLDivElement>(null);
  const m = useMusic();
  const adRef = useRef(false);
  adRef.current = m.ad;
  // Sin hueco a la vista y con un anuncio: el vídeo flota en una esquina para poder pulsar «Saltar»
  const [floating, setFloating] = useState<{ top: number; w: number } | null>(null);
  useEffect(() => {
    setPlayerHost(ref.current);
    let raf = 0;
    let last = '';
    const follow = () => {
      const el = ref.current!;
      const r = slot?.getBoundingClientRect();
      // Nunca se sale de su zona (el contenido o la barra pequeña): así no tapa la cabecera ni el menú
      const zone = slot?.closest('.content, .sheet')?.getBoundingClientRect();
      const float = !(r && r.width > 0) && adRef.current;
      const key = r ? `${r.left},${r.top},${r.width},${r.height},${zone?.top},${zone?.bottom},${!!slot!.closest('.sheet')},${float}` : `none${float}`;
      if (key !== last) {
        last = key;
        const clipTop = zone ? Math.max(0, zone.top - (r?.top ?? 0)) : 0;
        const clipBottom = zone && r ? Math.max(0, r.bottom - zone.bottom) : 0;
        if (!float) setFloating(null);
        if (r && r.width > 0) Object.assign(el.style, {
          left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, visibility: 'visible', zIndex: slot!.closest('.sheet') ? '85' : '',
          clipPath: clipTop || clipBottom ? `inset(${clipTop}px 0 ${clipBottom}px 0)` : '',
        });
        else if (float) {
          const dock = document.querySelector('.dock')?.getBoundingClientRect();
          const w = Math.min(280, window.innerWidth - 24);
          const top = (dock?.top ?? window.innerHeight) - w * 9 / 16 - 64;
          setFloating({ top: top + w * 9 / 16 + 4, w });
          Object.assign(el.style, { left: `${window.innerWidth - w - 12}px`, top: `${top}px`, width: `${w}px`, height: `${w * 9 / 16}px`, visibility: 'visible', zIndex: '70', clipPath: '' });
        }
        else Object.assign(el.style, { left: '-10000px', top: '0px', width: '320px', height: '180px', visibility: 'hidden' });
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      <div ref={ref} className="player-host" />
      {floating && <div className="ad-float-label" style={{ top: floating.top, width: floating.w }}>Anuncio de YouTube · la música empieza al terminar. Pulsa «Saltar» en el vídeo cuando aparezca.</div>}
    </>
  );
}

// ---------------------------------------------------------------- Controles
function Controls({ big }: { big?: boolean }) {
  const m = useMusic();
  return (
    <div className={`m-ctrl ${big ? 'big' : ''}`}>
      {big && <button className={m.shuffle ? 'on' : ''} onClick={() => { buzz(); toggleShuffle(); }} aria-label="Aleatorio">⤮</button>}
      <button onClick={() => { buzz(); prev(); }} aria-label="Anterior">⏮</button>
      <button className="play" onClick={() => { buzz(); toggle(); }} aria-label={m.playing ? 'Pausa' : 'Reproducir'}>{m.playing ? '❚❚' : '▶'}</button>
      <button onClick={() => { buzz(); next(); }} aria-label="Siguiente">⏭</button>
    </div>
  );
}

/** Controles de la música dentro del panel de audio (botón de arriba a la izquierda). */
export function AudioPanel({ onOpenList }: { onOpenList: () => void }) {
  const m = useMusic();
  const song = m.playlist.songs[m.index];
  return (
    <div className="audio-panel">
      <small>Música · {m.playlist.name}</small>
      {m.started && <PlayerSlot className="panel-video" />}
      <b className="audio-title">{song?.title ?? 'Sin empezar'}</b>
      {m.loading && !m.error && <small className="m-wait">{m.ad ? 'YouTube está poniendo un anuncio: la canción empieza al terminar. Pulsa «Saltar» en el vídeo cuando aparezca (si cambias de canción, puede salir otro).' : 'Cargando…'}</small>}
      {m.error && <small className="m-err">{m.error}</small>}
      <Controls big />
      <Volume label="Volumen de la música" get={getMusicVolume} set={setMusicVolume} />
      <button className="wide" onClick={() => { buzz(); onOpenList(); }}>Ver lista de canciones</button>
    </div>
  );
}

// ---------------------------------------------------------------- Pestaña
export function MusicTab() {
  const m = useMusic();
  const [search, setSearch] = useState(false);
  const song = m.playlist.songs[m.index];
  const listRef = useRef<HTMLOListElement>(null);

  // Al entrar, se ve la pista que está sonando
  useEffect(() => {
    // Solo se desplaza la lista (scrollIntoView movería también la pantalla entera)
    const list = listRef.current;
    const on = list?.querySelector<HTMLElement>('.on');
    if (list && on) list.scrollTop = on.offsetTop - list.clientHeight / 2 + on.clientHeight / 2;
  }, [m.playlist.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="music-tab">
      <div className="m-top">
        {m.started ? <PlayerSlot className="big-video" /> : (
          <button className="m-start" onClick={() => { buzz(); void playIndex(m.index < 0 ? 0 : m.index); }}>
            <span>▶</span>Empezar la música
          </button>
        )}
        <div className="m-now">
          <b>{song?.title ?? 'Elige una pista'}</b>
          {m.loading && !m.error && <small className="m-wait">{m.ad ? 'YouTube está poniendo un anuncio: la canción empieza al terminar. Pulsa «Saltar» en el vídeo cuando aparezca (si cambias de canción, puede salir otro).' : 'Cargando…'}</small>}
          {m.error && <small className="m-err">{m.error}</small>}
        </div>
        <Controls big />
      </div>

      <div className="m-list-head">
        <div>
          <small>Lista de Melodice</small>
          <b>{m.playlist.name}</b>
        </div>
        <button onClick={() => { buzz(); setSearch(true); }}>Cambiar</button>
      </div>

      <ol className="m-list" ref={listRef}>
        {m.playlist.songs.map((s, i) => (
          <li key={s.id + i} className={`${i === m.index ? 'on' : ''} ${m.failed[s.id] ? 'failed' : ''}`}>
            <button onClick={() => { buzz(); void playIndex(i); }}>
              <span className="n">{i === m.index && m.playing ? '♪' : i + 1}</span>
              <span className="t">{s.title}{m.failed[s.id] && <small>No disponible aquí (YouTube, código {m.failed[s.id]})</small>}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="note center">Listas de <a href="https://melodice.org" target="_blank" rel="noreferrer">Melodice.org</a> · vídeos de YouTube</p>

      {search && <Search onClose={() => setSearch(false)} />}
    </div>
  );
}

function Search({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<GameHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const m = useMusic();

  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    let live = true;
    const t = setTimeout(() => {
      searchGames(q.trim()).then((h) => { if (live) { setHits(h); setErr(null); } })
        .catch(() => { if (live) setErr('La búsqueda de otras listas no está disponible en esta versión de la app (o no hay conexión). La lista de ESDLA LCG sigue funcionando.'); });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const pick = async (slug: string) => {
    buzz(); setBusy(true); setErr(null);
    try {
      const p = await loadPlaylist(slug);
      if (!p.songs.length) throw new Error('vacía');
      choosePlaylist(p);
      onClose();
    } catch {
      setErr('No se ha podido cargar esa lista.');
    } finally { setBusy(false); }
  };

  return createPortal(
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet search-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h3>Buscar juego en Melodice</h3>
        <input className="text" autoFocus placeholder="Ej.: Arkham Horror, Gloomhaven…" value={q} onChange={(e) => setQ(e.target.value)} />
        {m.playlist.slug !== DEFAULT_PLAYLIST.slug && (
          <button className="wide" onClick={() => { buzz(); choosePlaylist(DEFAULT_PLAYLIST); onClose(); }}>Volver a «{DEFAULT_PLAYLIST.name}»</button>
        )}
        {err && <p className="m-err">{err}</p>}
        {busy && <p className="note center">Cargando lista…</p>}
        <div className="hits">
          {hits.map((h) => <button key={h.id} className="wide hit" onClick={() => void pick(h.id)} disabled={busy}>{h.label}</button>)}
        </div>
        <button className="wide ghost" onClick={onClose}>Cerrar</button>
      </div>
    </div>,
    document.body,
  );
}
