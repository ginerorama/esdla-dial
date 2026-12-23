import { DecksTab } from './Decks';
import { loadDeck, type Deck } from './ringsdb';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_THREAT, isOut, recordGame, type Result, lastSetup, load, newGame, questDiff, reduce, save, saveSetup, totalWill,
  type Action, type Game, type LogEntry,
} from './game';
import { HoldButton, Num, Sheet, Stepper, ThreatDial, Volume, buzz } from './ui';
import { click, getSfxVolume, isMuted, setMuted, setSfxVolume } from './sound';
import { AudioPanel, MusicTab, PlayerHost } from './MusicTab';
import { History } from './History';
import { QuestPath } from './QuestPath';
import { UpdateApp } from './UpdateApp';
import { useSwipeTabs } from './useSwipeTabs';
import { Counters } from './Counters';
import { StyleSwitch } from './StyleSwitch';
import { useMusic } from './music';

type Tab = 'threat' | 'quest' | 'decks' | 'music' | 'log';
const TABS: Tab[] = ['threat', 'quest', 'decks', 'music', 'log'];
const TAB_KEY = 'esdla-pestana';
const UNDO_LIMIT = 15;

export default function App() {
  // Al abrir, se recorta también el deshacer guardado por versiones anteriores (que guardaban hasta 150 pasos)
  const [saved, setSaved] = useState(() => { const s = load(); return s ? { ...s, undo: s.undo.slice(-UNDO_LIMIT) } : s; });
  const [saveOk, setSaveOk] = useState(true);
  useEffect(() => setSaveOk(save(saved)), [saved]);

  if (!saved) return <Setup onStart={(g) => setSaved({ game: g, undo: [] })} />;
  return (
    <>
      <Play game={saved.game} undo={saved.undo} setSaved={setSaved} />
      {!saveOk && <div className="save-warn">El móvil no deja guardar la partida (modo privado o sin espacio): si cierras la app, se perderá.</div>}
    </>
  );
}

// ======================================================================== Partida
function Play({ game, undo, setSaved }: {
  game: Game; undo: Game[]; setSaved: React.Dispatch<React.SetStateAction<ReturnType<typeof load>>>;
}) {
  // La pestaña se recuerda mientras la app siga abierta: si algo la recarga, vuelve al mismo sitio
  const [tab, setTab] = useState<Tab>(() => {
    try { const t = sessionStorage.getItem(TAB_KEY) as Tab | null; if (t && TABS.includes(t)) return t; } catch { /* */ }
    return 'threat';
  });
  useEffect(() => { try { sessionStorage.setItem(TAB_KEY, tab); } catch { /* */ } }, [tab]);
  const [confirm, setConfirm] = useState<'round' | 'end' | null>(null);
  const content = useRef<HTMLElement>(null);
  useSwipeTabs(content, TABS, tab, setTab);

  const dispatch = useCallback((a: Action) => {
    setSaved((s) => {
      if (!s) return s;
      const next = reduce(s.game, a);
      if (next === s.game) return s;
      return { game: next, undo: [...s.undo, s.game].slice(-UNDO_LIMIT) };
    });
  }, [setSaved]);

  const doUndo = () => { buzz(); setSaved((s) => (s && s.undo.length ? { game: s.undo[s.undo.length - 1], undo: s.undo.slice(0, -1) } : s)); };

  const finish = (r: Result) => { buzz(30); recordGame(game, r); sessionStorage.removeItem(TAB_KEY); setSaved(null); };
  const endRound = () => { buzz(20); setConfirm(null); dispatch({ t: 'endRound' }); };

  const tone = tab === 'quest' ? 'blue' : tab === 'threat' ? 'red' : tab === 'music' ? 'green' : tab === 'decks' ? 'blue' : 'gold';

  return (
    <>
    <PlayerHost />
    <div className={`app tone-${tone}`}>
      <header className="top">
        <AudioBtn onOpenList={() => setTab('music')} />
        <div className="round">
          <small>{game.scenario || 'Partida'}</small>
          <b>Ronda <Num value={game.round} /></b>
        </div>
        <div className="top-right">
          <button className="undo-btn" onClick={doUndo} disabled={!undo.length} aria-label="Deshacer">↶</button>
          <button className="end-btn" onClick={() => { buzz(); setConfirm('end'); }} aria-label="Terminar partida">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </header>

      <main ref={content} className={`content ${tab === 'music' ? 'fixed' : ''}`}>
        {tab === 'threat' && <ThreatTab game={game} dispatch={dispatch} onEndRound={() => setConfirm('round')} />}
        {tab === 'quest' && <QuestTab game={game} dispatch={dispatch} />}
        {tab === 'decks' && <DecksTab players={game.players} />}
        {tab === 'music' && <MusicTab />}
        {tab === 'log' && <LogTab log={game.log} started={game.started} />}
      </main>

      <div className="dock">
      <nav className="tabs">
        <TabBtn on={tab === 'threat'} onClick={() => setTab('threat')} icon={<img src="./img/ring.png" alt="" />} label="Amenaza" />
        <TabBtn on={tab === 'quest'} onClick={() => setTab('quest')} icon={<img src="./img/mision.svg" alt="" />} label="Misión" />
        <TabBtn on={tab === 'decks'} onClick={() => setTab('decks')} icon={<span className="ico">❖</span>} label="Mazos" />
        <TabBtn on={tab === 'music'} onClick={() => setTab('music')} icon={<span className="ico">♫</span>} label="Música" />
        <TabBtn on={tab === 'log'} onClick={() => setTab('log')} icon={<span className="ico">☰</span>} label="Registro" />
      </nav>
      </div>


      {confirm === 'round' && (
        <Sheet title={`Terminar la ronda ${game.round}`} onClose={() => setConfirm(null)}>
          <p className="note center">Cada jugador sube 1 de amenaza y empieza la ronda {game.round + 1}.</p>
          <button className="wide primary big" onClick={endRound}>Fin de ronda · +1 amenaza</button>
          <button className="wide ghost" onClick={() => { setConfirm(null); }}>Cancelar</button>
        </Sheet>
      )}
      {confirm === 'end' && (
        <Sheet title="Terminar la partida" onClose={() => setConfirm(null)}>
          <p className="note center">¿Cómo ha acabado? Se guardará en «Partidas jugadas» y volverás a la preparación.</p>
          <div className="end-choices">
            <button className="win" onClick={() => finish('victoria')}>★ Victoria</button>
            <button className="lose" onClick={() => finish('derrota')}>✕ Derrota</button>
          </div>
          <button className="wide" onClick={() => finish('abandonada')}>Abandonada (guardar igualmente)</button>
          <button className="wide danger" onClick={() => setSaved(null)}>Terminar sin guardar</button>
          <button className="wide ghost" onClick={() => { setConfirm(null); }}>Cancelar</button>
        </Sheet>
      )}
    </div>
    </>
  );
}

function TabBtn({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button className={on ? 'on' : ''} onClick={() => { buzz(); onClick(); }}>
      <span className="tab-ico">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

/** Activar o silenciar los efectos de sonido. */
/** Botón de audio: abre el panel con los efectos de sonido y los controles de la música. */
function AudioBtn({ onOpenList }: { onOpenList: () => void }) {
  const [open, setOpen] = useState(false);
  const [m, setM] = useState(isMuted);
  const music = useMusic();
  const toggleSfx = () => { const v = !m; setMuted(v); setM(v); buzz(); if (!v) click(); };
  return (
    <>
      <button className={`mute-btn ${music.playing ? 'playing' : ''}`} onClick={() => { buzz(); setOpen(true); }} aria-label="Audio">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" fillOpacity=".25" />
          {m && !music.playing ? <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" /> : <><path d="M16 9a4 4 0 0 1 0 6" /><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11" /></>}
        </svg>
      </button>
      {open && (
        <Sheet title="Audio" onClose={() => setOpen(false)}>
          <button className={`wide sfx-toggle ${m ? '' : 'on'}`} onClick={toggleSfx}>
            Efectos de sonido <b>{m ? 'Desactivados' : 'Activados'}</b>
          </button>
          <Volume label="Volumen de los efectos" get={getSfxVolume} set={setSfxVolume} disabled={m} onRelease={click} />
          <AudioPanel onOpenList={() => { setOpen(false); onOpenList(); }} />
          <StyleSwitch />
      <UpdateApp />
          <button className="wide ghost" onClick={() => setOpen(false)}>Cerrar</button>
        </Sheet>
      )}
    </>
  );
}

// ------------------------------------------------------------------------ Amenaza
function ThreatTab({ game, dispatch, onEndRound }: { game: Game; dispatch: (a: Action) => void; onEndRound: () => void }) {
  const solo = game.players.length === 1;
  return (
    <div className={`threat-tab ${solo ? 'solo' : 'multi'}`}>
      <img className="logo" src="./img/logo.png" alt="El Señor de los Anillos: El juego de cartas" draggable={false} />
      {game.players.map((p) => {
        const out = isOut(p);
        return (
          <section key={p.id} className={`pcard ${out ? 'out' : ''}`}>
            {!solo && <div className="pcard-head"><b>{p.name}</b></div>}
            <ThreatDial value={p.threat} />
            <div className="threat-btns">
              <HoldButton label="Restar amenaza" className="tb minus" onStep={() => { dispatch({ t: 'threat', player: p.id, delta: -1 }); }} disabled={p.threat <= 0}>−</HoldButton>
              <div className="bar"><i style={{ width: `${Math.min(100, (p.threat / MAX_THREAT) * 100)}%` }} /></div>
              <HoldButton label="Sumar amenaza" className="tb plus" onStep={() => { dispatch({ t: 'threat', player: p.id, delta: 1 }); }}>+</HoldButton>
            </div>
            {out && <div className="out-tag">Eliminado · amenaza {MAX_THREAT}</div>}
          </section>
        );
      })}
      <button className="wide end-round" onClick={() => { buzz(); onEndRound(); }}>Fin de ronda <small>+1 amenaza a cada jugador</small></button>
    </div>
  );
}

// ------------------------------------------------------------------------ Misión
function QuestTab({ game, dispatch }: { game: Game; dispatch: (a: Action) => void }) {
  const w = totalWill(game);
  const d = questDiff(game);
  const res = d > 0 ? `Éxito · +${d} de progreso` : d < 0 ? `Fracaso · +${-d} de amenaza${game.players.length > 1 ? ' a cada jugador' : ''}` : 'Empate · no pasa nada';
  const qp = game.questPoints;
  const done = qp > 0 && game.progress >= qp;
  return (
    <div className="quest-tab">
      <section className={`versus ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}`}>
        <div className="vs-side will"><Num value={w} /><small>Voluntad</small></div>
        <div className="vs-mid">vs</div>
        <div className="vs-side threat"><Num value={game.staging} /><small>Amenaza</small></div>
        <div className="vs-res">{res}</div>
      </section>

      <div className="quest-grid">
        <section className="panel">
          <h2>Voluntad</h2>
          {game.players.map((p) => (
            <div key={p.id} className={`row stack ${isOut(p) ? 'out' : ''}`}>
              {game.players.length > 1 && <span className="row-name">{p.name}</span>}
              <Stepper label="voluntad" tone="will" value={p.will} onChange={(delta) => dispatch({ t: 'will', player: p.id, delta })} />
            </div>
          ))}
        </section>

        <section className="panel">
          <h2>Amenaza</h2>
          <div className="row stack">
            <Stepper label="amenaza del área de preparación" tone="threat" value={game.staging} onChange={(delta) => dispatch({ t: 'staging', delta })} />
          </div>
        </section>
      </div>

      <section className={`panel stage ${done ? 'done' : ''}`}>
        <h2>Etapa {game.stage} de la misión{Array.from({ length: game.stage }, (_, i) => <img key={i} className="mision-ico" src="./img/mision.svg" alt="" />)}</h2>
        <div className="row">
          <span className="row-name">Puntos de misión</span>
          <Stepper label="puntos de misión" value={qp} onChange={(delta) => dispatch({ t: 'questPoints', delta })} />
        </div>
        <div className="row">
          <span className="row-name">Progreso</span>
          <Stepper label="progreso" tone="prog" value={game.progress} onChange={(delta) => dispatch({ t: 'progress', delta })} />
        </div>
        {qp > 0 && <QuestPath progress={game.progress} total={qp} />}
        <div className="stage-nav">
          {game.stage > 1 && <button className="ghost" onClick={() => { buzz(); dispatch({ t: 'prevStage' }); }} aria-label={`Volver a la etapa ${game.stage - 1}`}>‹ Etapa {game.stage - 1}</button>}
          <button className={done ? 'gold' : 'ghost'} onClick={() => { buzz(20); dispatch({ t: 'advanceStage' }); }}>
            {done ? (game.stage > 1 ? '★ ¡Completada! Avanzar' : '★ ¡Etapa completada! Avanzar') : game.stage > 1 ? 'Avanzar etapa' : 'Avanzar a la siguiente etapa'}
          </button>
        </div>
      </section>

      <Counters game={game} dispatch={dispatch} />
    </div>
  );
}

// ------------------------------------------------------------------------ Registro
const LOG_ICON: Record<LogEntry['kind'], string> = { round: '◆', 'quest-ok': '✔', 'quest-bad': '▲', 'quest-tie': '=', threat: '▲', stage: '★', info: '·' };

function LogTab({ log, started }: { log: LogEntry[]; started: number }) {
  return (
    <div className="log-tab">
      <CurrentLog log={log} started={started} />
      <History />
    </div>
  );
}

function CurrentLog({ log, started }: { log: LogEntry[]; started: number }) {
  const rounds = new Map<number, LogEntry[]>();
  for (const e of log) rounds.set(e.round, [...(rounds.get(e.round) ?? []), e]);
  const list = [...rounds.entries()].reverse();
  return (
    <>
      {list.map(([r, es]) => (
        <section key={r} className="panel">
          <h2>Ronda {r}</h2>
          {es.filter((e) => e.kind !== 'round').reverse().map((e, i) => (
            <div key={i} className={`log-line ${e.kind}`}>
              <i>{LOG_ICON[e.kind]}</i>
              <span>{e.text}</span>
            </div>
          ))}
          {es.every((e) => e.kind === 'round') && <p className="hint">Sin novedades todavía.</p>}
        </section>
      ))}
      <p className="note center">Partida empezada el {new Date(started).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })}</p>
    </>
  );
}

// ======================================================================== Preparación
function Setup({ onStart }: { onStart: (g: Game) => void }) {
  const last = lastSetup();
  type SP = { name: string; threat: number; deck?: Deck; link: string; busy?: boolean; err?: string };
  const [scenario, setScenario] = useState(last?.scenario ?? '');
  const [players, setPlayers] = useState<SP[]>(() => (last?.players ?? [{ name: 'Jugador 1', threat: 28 }]).map((p) => ({
    name: p.name, threat: p.threat, deck: typeof p.deck === 'object' ? p.deck : undefined, link: typeof p.deck === 'object' ? p.deck.url : '',
  })));

  const setCount = (n: number) => {
    buzz();
    setPlayers((ps) => Array.from({ length: n }, (_, i) => ps[i] ?? { name: `Jugador ${i + 1}`, threat: 28, link: '' }));
  };
  const upd = (i: number, v: Partial<SP>) => setPlayers((ps) => ps.map((p, j) => (j === i ? { ...p, ...v } : p)));

  const fetchDeck = async (i: number, link: string) => {
    if (!link.trim()) { upd(i, { deck: undefined, err: undefined }); return; }
    upd(i, { busy: true, err: undefined });
    try {
      const deck = await loadDeck(link);
      // La amenaza inicial pasa a ser la del mazo (se puede seguir ajustando)
      upd(i, { deck, busy: false, link: deck.url, threat: Math.min(49, deck.threat) });
     
    } catch (e) {
      upd(i, { deck: undefined, busy: false, err: (e as Error).message || 'No se ha podido cargar el mazo.' });
    }
  };

  const start = () => {
    buzz(20);
    const ps = players.map((p, i) => ({ name: p.name.trim() || `Jugador ${i + 1}`, threat: p.threat, deck: p.deck }));
    saveSetup({ scenario: scenario.trim(), players: ps });
    onStart(newGame(scenario.trim(), ps));
  };

  return (
    <div className="setup">
      <div className="banner">
        <img src="./img/portada.jpg" alt="" />
        <img className="logo" src="./img/logo.png" alt="El Señor de los Anillos: El juego de cartas" draggable={false} />
        <div className="banner-text">
          <small>El Señor de los Anillos · LCG</small>
          <h1>ESDLA Tracker</h1>
        </div>
      </div>

      <section className="panel">
        <h2>Escenario</h2>
        <input className="text" placeholder="Ej.: Pasaje por el Bosque Negro" value={scenario} onChange={(e) => setScenario(e.target.value)} />
      </section>

      <section className="panel">
        <h2>Jugadores</h2>
        <div className="seg">
          {[1, 2, 3, 4].map((n) => <button key={n} className={players.length === n ? 'sel' : ''} onClick={() => setCount(n)}>{n}</button>)}
        </div>
        {players.map((p, i) => (
          <div key={i} className="setup-player">
            <input className="text" value={p.name} onChange={(e) => upd(i, { name: e.target.value })} aria-label={`Nombre del jugador ${i + 1}`} />
            <div className="deck-link">
              <input className="text deck" inputMode="url" placeholder="Enlace del mazo en RingsDB (opcional)" value={p.link}
                onChange={(e) => upd(i, { link: e.target.value, err: undefined })}
                onBlur={() => { if (p.link.trim() !== (p.deck?.url ?? '')) void fetchDeck(i, p.link); }}
                onPaste={(e) => { const t = e.clipboardData.getData('text'); setTimeout(() => void fetchDeck(i, t), 0); }}
                aria-label={`Enlace de RingsDB del jugador ${i + 1}`} />
              {p.deck && <button className="deck-clear" onClick={() => { buzz(); upd(i, { deck: undefined, link: '' }); }} aria-label="Quitar mazo">✕</button>}
            </div>
            {p.busy && <small className="m-wait">Cargando el mazo de RingsDB…</small>}
            {p.err && <small className="m-err">{p.err}</small>}
            {p.deck && <small className="deck-ok">✓ {p.deck.name} · {p.deck.heroes.map((h) => h.name).join(', ')}</small>}
            <div className="row">
              <span className="row-name">Amenaza inicial</span>
              <Stepper label="amenaza inicial" tone="threat" value={p.threat} onChange={(d) => upd(i, { threat: Math.max(0, Math.min(49, p.threat + d)) })} />
            </div>
          </div>
        ))}
        <p className="hint">La amenaza inicial es la suma del coste de amenaza de tus héroes; si pegas el enlace de RingsDB se pone sola.</p>
      </section>

      <button className="primary big wide" onClick={start} disabled={players.some((p) => p.busy)}>Comenzar partida</button>
      <div style={{ height: 16 }} />
      <History />
      <StyleSwitch />
      <UpdateApp />
      <footer className="credits">
        <p><b>Creado por Joaquin Giner Lamia</b></p>
        <p>Aplicación gratuita con licencia <a href="https://creativecommons.org/licenses/by-nc/4.0/deed.es" target="_blank" rel="noreferrer license">Creative Commons BY-NC 4.0</a>: puedes usarla y modificarla citando al autor, sin fines comerciales.</p>
        <p>«El Señor de los Anillos: El juego de cartas» (LCG), su logotipo e ilustraciones son propiedad de Fantasy Flight Games. «El Señor de los Anillos» y sus personajes y lugares son marcas de Middle-earth Enterprises. La licencia no incluye ese material.</p>
        <p>Aplicación no oficial, hecha por aficionados y sin relación con esas empresas. Mazos de RingsDB y listas de música de Melodice.</p>
      </footer>
    </div>
  );
}
