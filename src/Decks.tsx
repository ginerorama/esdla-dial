import { useState } from 'react';
import { type Deck, type DeckCard, SPHERE_ES, TYPE_ES, cardImage, deckSize } from './ringsdb';
import { Sheet, buzz } from './ui';

/** Un mazo de RingsDB: héroes con su imagen y el resto de cartas agrupadas por tipo. */
export function DeckView({ deck }: { deck: Deck }) {
  const [card, setCard] = useState<DeckCard | null>(null);
  const groups = new Map<string, DeckCard[]>();
  for (const c of deck.cards) groups.set(c.type, [...(groups.get(c.type) ?? []), c]);
  const open = (c: DeckCard) => { buzz(); setCard(c); };
  const ORDER = Object.keys(TYPE_ES);
  const sorted = [...groups].sort((x, y) => (ORDER.indexOf(x[0]) + 99) % 99 - (ORDER.indexOf(y[0]) + 99) % 99);

  return (
    <div className="deck-view">
      <div className="deck-head">
        <b>{deck.name}</b>
        <small>{deckSize(deck)} cartas · amenaza inicial {deck.threat}</small>
        <a href={deck.url} target="_blank" rel="noreferrer">Abrir en RingsDB ↗</a>
      </div>
      <div className="deck-heroes">
        {deck.heroes.map((h) => (
          <button key={h.code} className={`hero sph-${h.sphere}`} onClick={() => open(h)}>
            <img src={cardImage(h.code)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
            <span>{h.name}</span>
            <small>{SPHERE_ES[h.sphere] ?? h.sphere} · {h.cost}</small>
          </button>
        ))}
      </div>
      {sorted.map(([type, list]) => (
        <div key={type} className="deck-group">
          <h4>{TYPE_ES[type] ?? type} <small>({list.reduce((a, c) => a + c.qty, 0)})</small></h4>
          {list.map((c) => (
            <button key={c.code} className={`deck-card sph-${c.sphere}`} onClick={() => open(c)}>
              <span className="q">{c.qty}×</span>
              <span className="nm">{c.name}</span>
              {c.cost !== '' && <span className="cost">{c.cost}</span>}
            </button>
          ))}
        </div>
      ))}
      {deck.side.length > 0 && (
        <div className="deck-group">
          <h4>Banquillo</h4>
          {deck.side.map((c) => (
            <button key={c.code} className={`deck-card sph-${c.sphere}`} onClick={() => open(c)}>
              <span className="q">{c.qty}×</span><span className="nm">{c.name}</span>
            </button>
          ))}
        </div>
      )}
      {card && (
        <Sheet title={card.name} onClose={() => setCard(null)}>
          <img className="card-big" src={cardImage(card.code)} alt={card.name} onError={(e) => { e.currentTarget.replaceWith(Object.assign(document.createElement('p'), { className: 'note center', textContent: 'La imagen necesita conexión.' })); }} />
          <a className="wide link-btn" href={`https://ringsdb.com/card/${card.code}`} target="_blank" rel="noreferrer">Ver la carta en RingsDB ↗</a>
          <button className="wide ghost" onClick={() => setCard(null)}>Cerrar</button>
        </Sheet>
      )}
    </div>
  );
}

/** Pestaña «Mazos»: el mazo de cada jugador de la partida. */
export function DecksTab({ players }: { players: { name: string; deck?: Deck | string }[] }) {
  const withDeck = players.filter((p) => p.deck && typeof p.deck === 'object');
  const [sel, setSel] = useState(0);
  if (!withDeck.length) {
    return (
      <section className="panel">
        <h2>Mazos</h2>
        <p className="hint">En esta partida no hay mazos de RingsDB. Al preparar la próxima, pega en cada jugador el enlace de su mazo de RingsDB y aquí podrás verlo.</p>
      </section>
    );
  }
  const i = Math.min(sel, withDeck.length - 1);
  const p = withDeck[i];
  return (
    <section className="panel">
      {withDeck.length > 1 && (
        <div className="seg deck-tabs">
          {withDeck.map((x, j) => <button key={j} className={j === i ? 'sel' : ''} onClick={() => { buzz(); setSel(j); }}>{x.name}</button>)}
        </div>
      )}
      {withDeck.length === 1 && <h2>{p.name}</h2>}
      <DeckView deck={p.deck as Deck} />
    </section>
  );
}
