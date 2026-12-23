import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { MAX_THREAT } from './game';
import { click } from './sound';

type Stat = 'will' | 'threat' | 'quest' | 'prog';

export const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* iOS no vibra */ } };

/** Botón que repite la acción mientras se mantiene pulsado. */
export function HoldButton({ onStep, className, children, label, disabled }: {
  onStep: () => void; className?: string; children: React.ReactNode; label: string; disabled?: boolean;
}) {
  const timer = useRef<number>();
  const step = useRef(onStep);
  step.current = onStep;
  const stop = () => { window.clearTimeout(timer.current); timer.current = undefined; };
  useEffect(() => stop, []);
  const start = (e: React.PointerEvent) => {
    if (disabled || e.button > 0) return;
    e.preventDefault();
    step.current(); click(); buzz();
    let delay = 420;
    const loop = () => { step.current(); click(); buzz(4); delay = Math.max(70, delay * 0.8); timer.current = window.setTimeout(loop, delay); };
    timer.current = window.setTimeout(loop, delay);
  };
  return (
    <button type="button" data-paso className={className} aria-label={label} disabled={disabled}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onStep(); click(); } }}>
      {children}
    </button>
  );
}

/** Número con − y + a los lados. */
export function Stepper({ value, onChange, min = 0, tone, size = 'md', label }: {
  value: number; onChange: (delta: number) => void; min?: number; tone?: Exclude<Stat, 'quest'>; size?: 'md' | 'lg'; label: string;
}) {
  return (
    <div className={`stepper ${size} ${tone ?? ''}`}>
      <HoldButton label={`Restar ${label}`} onStep={() => { onChange(-1); }} disabled={value <= min}>−</HoldButton>
      <Num value={value} />
      <HoldButton label={`Sumar ${label}`} onStep={() => { onChange(1); }}>+</HoldButton>
    </div>
  );
}

/** Hacia dónde cambió el número en este render ('up' / 'down'), para animarlo. */
function useDirection(v: number) {
  const prev = useRef(v);
  const dir = useRef('');
  if (v !== prev.current) { dir.current = v > prev.current ? 'up' : 'down'; prev.current = v; }
  return dir.current;
}

/** Número que «late» hacia arriba o hacia abajo cuando cambia. */
export function Num({ value, className }: { value: number; className?: string }) {
  const dir = useDirection(value);
  return <b key={value} className={`num ${dir} ${className ?? ''}`}>{value}</b>;
}

/** El dial de amenaza, como el de la caja: decenas a la izquierda y unidades a la derecha. */
export function ThreatDial({ value, onTap }: { value: number; onTap?: () => void }) {
  const t = Math.max(0, Math.min(99, value));
  const dir = useDirection(t);
  const cls = t >= MAX_THREAT ? 'dead' : t >= 40 ? 'danger' : '';
  return (
    <div className={`dial ${cls}`} onClick={onTap} role="img" aria-label={`Amenaza ${t}`}>
      <img src="./img/amenaza.png" alt="" draggable={false} />
      {/* Cuadros negros fijos que tapan los números dibujados en la imagen; encima solo cambian las cifras */}
      <span className="digit-bg tens" />
      <span className="digit-bg units" />
      <span key={`a${t}`} className={`digit tens ${dir}`}>{Math.floor(t / 10)}</span>
      <span key={`b${t}`} className={`digit units ${dir}`}>{t % 10}</span>
    </div>
  );
}

/** Hoja que sube desde abajo, para menús y confirmaciones. Se cierra deslizándola hacia abajo. */
export function Sheet({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  // Eventos nativos: los de React subirían también a la hoja de debajo cuando hay una encima de otra
  useEffect(() => {
    const el = ref.current!;
    let x0 = 0, y0 = 0, dy = 0, t0 = 0, mode: 'no' | 'wait' | 'drag' = 'no';
    const start = (e: TouchEvent) => {
      const t = e.target as Element;
      mode = e.touches.length === 1 && el.scrollTop <= 0 && !t.closest('input') ? 'wait' : 'no';
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dy = 0; t0 = e.timeStamp;
    };
    const move = (e: TouchEvent) => {
      if (mode === 'no') return;
      const dx = Math.abs(e.touches[0].clientX - x0);
      dy = e.touches[0].clientY - y0;
      if (mode === 'wait') {
        if (Math.max(dx, Math.abs(dy)) < 8) return;
        if (dy <= dx) { mode = 'no'; return; } // desplaza la lista o pasa de carta
        mode = 'drag';
        el.style.animation = 'none';
      }
      if (e.cancelable) e.preventDefault();
      el.style.transition = 'none';
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const end = (e: TouchEvent) => {
      if (mode !== 'drag') return;
      mode = 'no';
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - t0) > 0.6;
      if (e.type === 'touchend' && (dy > 100 || fast)) { close.current(); return; }
      el.style.transition = 'transform .2s';
      el.style.transform = '';
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    };
  }, []);

  // Al cerrarse, por el camino que sea, una copia de la hoja baja y se desvanece; la real ya no está
  useLayoutEffect(() => {
    const bg = ref.current!.parentElement!;
    return () => {
      const old = ref.current ?? bg.querySelector<HTMLDivElement>('.sheet')!;
      const from = old.style.transform || 'none', top = old.scrollTop;
      const ghost = bg.cloneNode(true) as HTMLElement;
      queueMicrotask(() => {
        if (bg.isConnected) return; // sigue abierta (React la remonta en desarrollo)
        const sheet = ghost.querySelector<HTMLElement>('.sheet')!;
        ghost.classList.add('closing');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.append(ghost);
        sheet.scrollTop = top;
        const o = { duration: 220, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' } as const;
        ghost.querySelector('.sheet-veil')!.animate([{ opacity: 1 }, { opacity: 0 }], o);
        sheet.animate([{ transform: from }, { transform: 'translateY(100%)' }], o).finished.catch(() => {}).then(() => ghost.remove());
      });
    };
  }, []);

  // Se monta en <body> para quedar por encima de todo, se abra desde donde se abra
  return createPortal(
    <div className="sheet-bg" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="sheet-veil" />
      <div ref={ref} className={`sheet ${className}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h3>{title}</h3>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Control deslizante de volumen (0–100). */
export function Volume({ label, get, set, disabled, onRelease }: { label: string; get: () => number; set: (v: number) => void; disabled?: boolean; onRelease?: () => void }) {
  const [v, setV] = useState(get);
  return (
    <label className={`volume ${disabled ? 'off' : ''}`}>
      <span>{label}</span>
      <input type="range" min={0} max={100} step={1} value={v} disabled={disabled}
        onChange={(e) => { const n = Number(e.target.value); setV(n); set(n); }}
        onPointerUp={onRelease} onKeyUp={onRelease} aria-label={label} />
      <b>{v}%</b>
    </label>
  );
}
