// Evita el «deslizar hacia abajo para recargar» del navegador: se perdía el sitio en plena partida.
// El CSS (overscroll-behavior en html) basta en la mayoría de móviles; esto cubre el resto.

/** ¿Hay algo bajo el dedo que todavía pueda desplazarse hacia arriba? */
function canScrollUp(el: Element | null): boolean {
  for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
    if (e.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true;
  }
  return (document.scrollingElement?.scrollTop ?? 0) > 0; // la página entera también cuenta
}

export function blockPullToRefresh() {
  let x0 = 0, y0 = 0;
  document.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1 || !e.cancelable) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (dy > 0 && dy > dx && !canScrollUp(e.target as Element)) e.preventDefault();
  }, { passive: false });
}
