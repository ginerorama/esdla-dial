import { useRef, useState } from 'react';
import { deletePlayed, exportHistory, importHistory, loadHistory, type Played } from './game';
import { Sheet, buzz } from './ui';
import { DeckView } from './Decks';
import type { Deck } from './ringsdb';

const deckName = (d?: Deck | string) => (typeof d === 'string' ? d : d?.name);

const RES: Record<Played['result'], { label: string; cls: string; icon: string }> = {
  victoria: { label: 'Victoria', cls: 'win', icon: '★' },
  derrota: { label: 'Derrota', cls: 'lose', icon: '✕' },
  abandonada: { label: 'Abandonada', cls: 'quit', icon: '–' },
};
const fecha = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const hora = (t: number) => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const dur = (p: Played) => { const m = Math.round((p.ended - p.started) / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Lista de partidas jugadas, con resumen, detalle y copia de seguridad. */
export function History() {
  const [list, setList] = useState(loadHistory);
  const [open, setOpen] = useState<Played | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [sure, setSure] = useState(false); // borrar pide un segundo toque
  const [deckSel, setDeckSel] = useState(0); // jugador cuyo mazo se ve en «Mazo jugador»
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => setList(loadHistory());

  const wins = list.filter((p) => p.result === 'victoria').length;
  const losses = list.filter((p) => p.result === 'derrota').length;

  const onImport = async (f?: File) => {
    if (!f) return;
    try { const n = await importHistory(f); setMsg(n ? `Importadas ${n} partidas.` : 'No había partidas nuevas en el archivo.'); refresh(); }
    catch (e) { setMsg(String((e as Error).message ?? e)); }
    if (file.current) file.current.value = '';
  };

  return (
    <section className="panel history">
      <h2>Partidas jugadas</h2>
      {list.length > 0 ? (
        <p className="h-sum">{pl(list.length, 'partida')} · <span className="win">{pl(wins, 'victoria')}</span> · <span className="lose">{pl(losses, 'derrota')}</span></p>
      ) : <p className="hint">Todavía no hay partidas guardadas. Al terminar una, márcala como victoria o derrota y aparecerá aquí.</p>}

      <div className="h-list">
        {list.map((p) => (
          <button key={p.id} className={`h-item ${RES[p.result].cls}`} onClick={() => { buzz(); setOpen(p); setDeckSel(0); }}>
            <i>{RES[p.result].icon}</i>
            <span className="h-main">
              <b>{p.scenario || 'Partida sin escenario'}</b>
              <small>{fecha(p.ended)} · {pl(p.rounds, 'turno')} · amenaza final {p.players.map((x) => x.threat).join(' / ')}</small>
              {p.players.some((x) => x.deck) && <small className="h-decks">{p.players.map((x) => deckName(x.deck) || '—').join(' · ')}</small>}
            </span>
          </button>
        ))}
      </div>

      <div className="h-backup">
        <button onClick={() => { buzz(); exportHistory(); }} disabled={!list.length}>Exportar copia</button>
        <button onClick={() => { buzz(); file.current?.click(); }}>Importar copia</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void onImport(e.target.files?.[0])} />
      </div>
      {msg && <p className="note center">{msg}</p>}

      {open && (
        <Sheet title={open.scenario || 'Partida sin escenario'} onClose={() => { setOpen(null); setSure(false); }}>
          <div className={`h-result ${RES[open.result].cls}`}>{RES[open.result].icon} {RES[open.result].label}</div>
          <p className="note center">{fecha(open.started)}, de {hora(open.started)} a {hora(open.ended)} ({dur(open)}) · etapa {open.stage}</p>
          <div className="h-stats"><div><b>{open.rounds}</b><small>{open.rounds === 1 ? 'turno' : 'turnos'}</small></div><div><b>{open.players.map((x) => x.threat).join(' / ')}</b><small>amenaza final</small></div></div>
          <div className="h-players">
            {open.players.map((x, i) => (
              <div key={i}>
                <span>{x.name}</span>
                {x.deck && (typeof x.deck === 'object'
                  ? <button className="h-deck" onClick={() => { buzz(); setDeckSel(i); document.querySelector('.h-decksec')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{x.deck.name} ›</button>
                  : <small className="h-deck">Mazo: {x.deck}</small>)}
                <b>{x.threat}</b><small>amenaza final · empezó en {x.startThreat}</small>
              </div>
            ))}
          </div>
          <PlayerDecks players={open.players} sel={deckSel} onSel={setDeckSel} />
          <div className="h-log">
            {open.log.map((e, i) => <div key={i} className={e.kind}><small>R{e.round}</small> {e.text}</div>)}
          </div>
          <button className="wide danger" onClick={() => {
            if (!sure) { setSure(true); return; }
            deletePlayed(open.id); setOpen(null); setSure(false); refresh();
          }}>{sure ? 'Pulsa otra vez para borrarla definitivamente' : 'Borrar del historial'}</button>
          <button className="wide ghost" onClick={() => { setOpen(null); setSure(false); }}>Cerrar</button>
        </Sheet>
      )}
    </section>
  );
}

/** Sección «Mazo jugador» de una partida guardada: el mazo de RingsDB de cada jugador. */
function PlayerDecks({ players, sel, onSel }: { players: Played['players']; sel: number; onSel: (i: number) => void }) {
  const idx = players.map((p, i) => (p.deck && typeof p.deck === 'object' ? i : -1)).filter((i) => i >= 0);
  const cur = idx.includes(sel) ? sel : idx[0];
  return (
    <div className="h-decksec">
      <h3>Mazo jugador</h3>
      {!idx.length ? <p className="hint">En esta partida no se guardó ningún mazo de RingsDB.</p> : (
        <>
          {idx.length > 1 && (
            <div className="seg deck-tabs">
              {idx.map((i) => <button key={i} className={i === cur ? 'sel' : ''} onClick={() => { buzz(); onSel(i); }}>{players[i].name}</button>)}
            </div>
          )}
          {idx.length === 1 && <p className="note center">{players[cur].name}</p>}
          <DeckView deck={players[cur].deck as Deck} />
        </>
      )}
    </div>
  );
}
