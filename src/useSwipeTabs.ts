import { useEffect, useRef, type RefObject } from 'react';

/** Cambia de sección deslizando el dedo a los lados. El contenido acompaña al dedo y la sección nueva entra por su lado. */
export function useSwipeTabs<T extends string>(ref: RefObject<HTMLElement>, order: readonly T[], tab: T, setTab: (t: T) => void) {
  const now = useRef({ tab, setTab });
  now.current = { tab, setTab };

  useEffect(() => {
    const el = ref.current!;
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, mode: 'no' | 'wait' | 'drag' = 'no';
    const page = () => el.firstElementChild as HTMLElement | null;
    const near = (d: number) => order[order.indexOf(now.current.tab) + (d < 0 ? 1 : -1)];

    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      // Fuera: varios dedos, los − / + (se mantienen pulsados), campos de texto y el borde (gesto «atrás» del móvil)
      const free = e.touches.length === 1 && t.clientX > 20 && t.clientX < innerWidth - 20 && !(e.target as Element).closest('[data-paso], input');
      mode = free ? 'wait' : 'no';
      x0 = t.clientX; y0 = t.clientY; t0 = e.timeStamp; dx = 0;
    };
    const move = (e: TouchEvent) => {
      if (mode === 'no') return;
      dx = e.touches[0].clientX - x0;
      const dy = Math.abs(e.touches[0].clientY - y0);
      if (mode === 'wait') {
        if (Math.max(Math.abs(dx), dy) < 10) return;
        if (Math.abs(dx) < dy * 1.5) { mode = 'no'; return; } // es desplazamiento vertical
        mode = 'drag';
      }
      if (e.cancelable) e.preventDefault();
      const p = page();
      if (p) p.style.transform = `translateX(${near(dx) ? dx : dx / 5}px)`; // en los extremos ofrece resistencia
    };
    const end = (e: TouchEvent) => {
      if (mode !== 'drag') return;
      mode = 'no';
      const p = page(), to = near(dx);
      const far = Math.abs(dx) > innerWidth * 0.25 || (Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, e.timeStamp - t0) > 0.4);
      if (p) p.style.transform = '';
      if (e.type === 'touchend' && to && far) now.current.setTab(to);
      else p?.animate([{ transform: `translateX(${to ? dx : dx / 5}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    };
  }, [ref, order]);

  // Entrada de la sección nueva, también al tocar el menú
  const prev = useRef(tab);
  useEffect(() => {
    if (prev.current === tab) return;
    const side = order.indexOf(tab) > order.indexOf(prev.current) ? 1 : -1;
    prev.current = tab;
    ref.current!.scrollTop = 0;
    ref.current!.firstElementChild?.animate([{ transform: `translateX(${side * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }, [tab, order, ref]);
}
