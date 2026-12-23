import { useState } from 'react';
import { getStyle, setStyle, type Style } from './theme';
import { buzz } from './ui';

export function StyleSwitch() {
  const [s, setS] = useState(getStyle);
  const pick = (v: Style) => { buzz(); setStyle(v); setS(v); };
  return (
    <div className="style-switch" role="group" aria-label="Estilo de la app">
      Estilo
      <button className={s === 'clasico' ? 'sel' : ''} aria-pressed={s === 'clasico'} onClick={() => pick('clasico')}>Clásico</button>
      <button className={s === 'pergamino' ? 'sel' : ''} aria-pressed={s === 'pergamino'} onClick={() => pick('pergamino')}>Pergamino (prueba)</button>
    </div>
  );
}
