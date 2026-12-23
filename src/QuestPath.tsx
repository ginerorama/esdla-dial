import { Num } from './ui';

// El camino va de izquierda a derecha; su altura depende solo de x, así todo (trazo, marcas y farol) encaja.
const X0 = 16, X1 = 292;
const y = (x: number) => 64 + 7 * Math.sin(x / 21) - 16 * ((x - X0) / (X1 - X0)) ** 2;
const TRAIL = Array.from({ length: 70 }, (_, i) => X0 + ((X1 - X0) * i) / 69)
  .map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y(x).toFixed(1)}`).join('');

/** Progreso de la etapa: un sendero entre montañas que se ilumina hasta donde ha llegado la compañía. */
export function QuestPath({ progress, total }: { progress: number; total: number }) {
  const f = Math.min(1, progress / total);
  const at = X0 + (X1 - X0) * f;
  const left = Math.max(0, total - progress);
  const marks = total <= 30 ? Array.from({ length: total - 1 }, (_, i) => i + 1) : [];
  return (
    <div className={`qpath ${left ? '' : 'done'}`} role="img" aria-label={`Progreso ${progress} de ${total}`}>
      <svg viewBox="0 0 320 88" aria-hidden="true">
        <defs>
          <linearGradient id="qp-sky" x1="0" x2="1"><stop offset="0" stopColor="#12202a" /><stop offset=".65" stopColor="#2a2418" /><stop offset="1" stopColor="#5a3d16" /></linearGradient>
          <linearGradient id="qp-lit" x1="0" x2="1"><stop offset="0" stopColor="#3fae58" /><stop offset=".6" stopColor="#b9d65c" /><stop offset="1" stopColor="#ffd86b" /></linearGradient>
          <radialGradient id="qp-glow"><stop offset="0" stopColor="#ffe9a8" stopOpacity=".95" /><stop offset=".35" stopColor="#ffc850" stopOpacity=".45" /><stop offset="1" stopColor="#ffb030" stopOpacity="0" /></radialGradient>
          <clipPath id="qp-done"><rect className="qp-clip" x="0" y="0" width="320" height="88" style={{ transform: `scaleX(${at / 320})` }} /></clipPath>
        </defs>
        <rect width="320" height="88" rx="10" fill="url(#qp-sky)" />
        <circle className="qp-sun" cx="292" cy="26" r="34" fill="url(#qp-glow)" />
        <path d="M0 58L26 34 42 46 70 20 96 48 118 32 142 52 172 24 196 46 222 30 246 48 292 14 320 40V88H0Z" fill="#1b2a30" opacity=".85" />
        <path d="M70 20L62 28 69 27 74 31 80 30ZM172 24L164 31 171 30 177 34 183 34ZM292 14L281 23 290 22 297 27 304 25Z" fill="#d9e2dc" opacity=".55" />
        <path d="M0 70Q40 52 86 66T170 62 250 60 320 48V88H0Z" fill="#12180f" />
        <path d={TRAIL} className="qp-trail" />
        <g clipPath="url(#qp-done)">
          <path d={TRAIL} className="qp-halo" />
          <path d={TRAIL} className="qp-lit" stroke="url(#qp-lit)" />
        </g>
        {marks.map((n) => {
          const x = X0 + ((X1 - X0) * n) / total;
          return <circle key={n} cx={x} cy={y(x)} r={total <= 15 ? 2.4 : 1.6} className={n <= progress ? 'qp-mark on' : 'qp-mark'} />;
        })}
        {/* Meta: estrella de ocho puntas */}
        <g transform={`translate(${X1} ${y(X1)})`} className="qp-goal">
          <path d="M0-12L2.6-3.6 8-8 3.6-2.6 12 0 3.6 2.6 8 8 2.6 3.6 0 12-2.6 3.6-8 8-3.6 2.6-12 0-3.6-2.6-8-8-2.6-3.6Z" />
        </g>
        {left > 0 && (
          <g className="qp-lamp" style={{ transform: `translate(${at}px, ${y(at)}px)` }}>
            <circle r="15" fill="url(#qp-glow)" />
            <path d="M0-7L4.5 0 0 7-4.5 0Z" />
          </g>
        )}
        <rect x=".75" y=".75" width="318.5" height="86.5" rx="9.5" fill="none" stroke="#e2b85a" strokeOpacity=".5" strokeWidth="1.5" />
        <rect x="4" y="4" width="312" height="80" rx="7" fill="none" stroke="#e2b85a" strokeOpacity=".2" />
      </svg>
      <div className="qpath-count">
        <span className="qp-frac"><Num value={progress} /><i>/</i><b>{total}</b></span>
        <small>{left ? `${left === 1 ? 'Queda' : 'Quedan'} ${left}` : 'Etapa completada'}</small>
      </div>
    </div>
  );
}
