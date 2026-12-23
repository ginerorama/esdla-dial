import { useState } from 'react';
import { getStyle, setStyle, type Style } from './theme';
import { buzz } from './ui';

export function StyleSwitch() {
  const [s, setS] = useState(getStyle);
  const pick = (v: Style) => { buzz(); setStyle(v); setS(v); };
  return (
    <div className="style-switch" role="group" aria-label="Estilo de la app">
      Estilo
      <button className={s === 'claro' ? 'sel' : ''} aria-pressed={s === 'claro'} onClick={() => pick('claro')}>Claro</button>
      <button className={s === 'oscuro' ? 'sel' : ''} aria-pressed={s === 'oscuro'} onClick={() => pick('oscuro')}>Oscuro</button>
    </div>
  );
}
