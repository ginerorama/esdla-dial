import { useState } from 'react';
import type { Action, Counter, Game } from './game';
import { Sheet, Stepper, buzz } from './ui';

/** Contadores que crea el propio jugador, con nombre y − / +. Tocando el nombre se cambia o se quita. */
export function Counters({ game, dispatch }: { game: Game; dispatch: (a: Action) => void }) {
  const [edit, setEdit] = useState<Counter | 'new' | null>(null);
  return (
    <div className="counters">
      {(game.counters ?? []).map((c) => (
        <section key={c.id} className="panel">
          <button className="counter-name" onClick={() => { buzz(); setEdit(c); }} aria-label={`Editar contador ${c.name}`}>{c.name}</button>
          <Stepper label={c.name} value={c.value} onChange={(delta) => dispatch({ t: 'counter', id: c.id, delta })} />
        </section>
      ))}
      <button className="add-counter" onClick={() => { buzz(); setEdit('new'); }}>+ Añadir contador</button>
      {edit && <CounterSheet counter={edit === 'new' ? null : edit} onClose={() => setEdit(null)} dispatch={dispatch} />}
    </div>
  );
}

function CounterSheet({ counter, onClose, dispatch }: { counter: Counter | null; onClose: () => void; dispatch: (a: Action) => void }) {
  const [name, setName] = useState(counter?.name ?? '');
  const ok = name.trim();
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    dispatch(counter ? { t: 'renameCounter', id: counter.id, name: ok } : { t: 'addCounter', name: ok });
    onClose();
  };
  return (
    <Sheet title={counter ? 'Editar contador' : 'Nuevo contador'} onClose={onClose}>
      <form className="counter-form" onSubmit={save}>
        <input className="text" autoFocus={!counter} maxLength={24} placeholder="Nombre, p. ej.: Recursos" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del contador" />
        <button type="submit" className="primary wide" disabled={!ok}>{counter ? 'Guardar nombre' : 'Crear contador'}</button>
        {counter && <button type="button" className="danger wide" onClick={() => { buzz(); dispatch({ t: 'removeCounter', id: counter.id }); onClose(); }}>Quitar contador</button>}
        <button type="button" className="ghost wide" onClick={onClose}>Cancelar</button>
      </form>
    </Sheet>
  );
}
