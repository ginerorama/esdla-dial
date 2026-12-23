import { Num } from './ui';

/** Progreso de la etapa: un itinerario recto con un punto por cada punto de misión y el recuento debajo. */
export function QuestPath({ progress, total }: { progress: number; total: number }) {
  const at = Math.min(1, progress / total) * 100;
  const left = Math.max(0, total - progress);
  const dots = total <= 30 ? Array.from({ length: total }, (_, i) => i + 1) : [total]; // con más, solo la meta
  return (
    <div className={`qpath ${left ? '' : 'done'}`} role="img" aria-label={`Progreso ${progress} de ${total}`}>
      <div className={`qp-line ${total > 15 ? 'many' : ''}`}>
        <i className="qp-fill" style={{ width: `${at}%` }} />
        {dots.map((n) => (
          <i key={n} className={`qp-dot ${n <= progress ? 'on' : ''} ${n === total ? 'goal' : ''}`} style={{ left: `${(n / total) * 100}%` }} />
        ))}
        {left > 0 && <i className="qp-here" style={{ left: `${at}%` }} />}
      </div>
      <div className="qpath-count">
        <span className="qp-frac"><Num value={progress} /><i>/</i><b>{total}</b></span>
        <small>{left ? `${left === 1 ? 'Queda' : 'Quedan'} ${left}` : 'Etapa completada'}</small>
      </div>
    </div>
  );
}
