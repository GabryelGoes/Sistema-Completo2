/** Metro Spatial Transition — Refined Edition (FLIP + perspectiva leve). */

export const METRO_SPATIAL_MS = 380;
export const METRO_SPATIAL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** Fechamento: espelho da curva de abertura (rápido no início → desacelera). */
export const METRO_SPATIAL_EASE_CLOSE = 'cubic-bezier(0.64, 0, 0.78, 0)';
export const METRO_SPATIAL_PERSPECTIVE = '1600px';
export const METRO_SPATIAL_ROTATE_Y = 12;

export type MetroOriginSnapshot = {
  cardId: string;
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: string;
};

export function prefersMetroReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function captureBoardCardOrigin(cardId: string): MetroOriginSnapshot | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(
    `[data-apple-board-card="${CSS.escape(cardId)}"]`
  ) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return null;
  const cs = window.getComputedStyle(el);
  return {
    cardId,
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    borderRadius: cs.borderRadius || '16px',
  };
}

function waitTransition(el: HTMLElement, ms: number): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener('transitionend', onEnd);
      resolve();
    };
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== el) return;
      if (e.propertyName !== 'transform' && e.propertyName !== 'opacity') return;
      finish();
    };
    el.addEventListener('transitionend', onEnd);
    window.setTimeout(finish, ms + 80);
  });
}

function clearMetroInline(el: HTMLElement) {
  el.style.transition = '';
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.borderRadius = '';
  el.style.opacity = '';
  el.style.willChange = '';
  el.style.overflow = '';
}

/**
 * Abertura: shell do modal começa no card (FLIP invert + rotateY) e expande até o layout final.
 */
export async function runMetroSpatialOpen(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  origin: MetroOriginSnapshot;
  content?: HTMLElement | null;
}): Promise<void> {
  const { shell, backdrop, origin, content } = opts;
  if (prefersMetroReducedMotion()) return;

  const last = shell.getBoundingClientRect();
  if (last.width < 8 || last.height < 8) return;

  const sx = origin.width / last.width;
  const sy = origin.height / last.height;
  const dx = origin.left - last.left;
  const dy = origin.top - last.top;

  shell.classList.add('metro-spatial-shell');
  shell.style.willChange = 'transform, opacity, border-radius';
  shell.style.transformOrigin = 'top left';
  shell.style.overflow = 'hidden';
  shell.style.borderRadius = origin.borderRadius;
  shell.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotateY(${METRO_SPATIAL_ROTATE_Y}deg)`;
  shell.style.opacity = '1';
  shell.style.transition = 'none';

  if (content) {
    content.style.willChange = 'transform, opacity';
    content.style.transformOrigin = 'top left';
    content.style.transform = `scale(${1 / sx}, ${1 / sy})`;
    content.style.opacity = '0.35';
    content.style.transition = 'none';
  }

  if (backdrop) {
    backdrop.style.willChange = 'opacity';
    backdrop.style.opacity = '0';
    backdrop.style.transition = 'none';
  }

  // Force invert paint before releasing to Final.
  void shell.offsetWidth;

  const ease = METRO_SPATIAL_EASE;
  const ms = METRO_SPATIAL_MS;
  shell.style.transition = [
    `transform ${ms}ms ${ease}`,
    `border-radius ${ms}ms ${ease}`,
    `opacity ${ms}ms ${ease}`,
  ].join(', ');
  shell.style.transform = 'translate(0px, 0px) scale(1, 1) rotateY(0deg)';
  shell.style.borderRadius = '';
  shell.style.opacity = '1';

  if (content) {
    content.style.transition = [
      `transform ${ms}ms ${ease}`,
      `opacity ${Math.round(ms * 0.85)}ms ${ease}`,
    ].join(', ');
    content.style.transform = 'scale(1, 1)';
    content.style.opacity = '1';
  }

  if (backdrop) {
    backdrop.style.transition = `opacity ${ms}ms ${ease}`;
    backdrop.style.opacity = '';
  }

  await waitTransition(shell, ms);
  clearMetroInline(shell);
  shell.classList.remove('metro-spatial-shell');
  if (content) {
    content.style.transition = '';
    content.style.transform = '';
    content.style.transformOrigin = '';
    content.style.opacity = '';
    content.style.willChange = '';
  }
  if (backdrop) {
    backdrop.style.transition = '';
    backdrop.style.opacity = '';
    backdrop.style.willChange = '';
  }
}

/**
 * Fechamento: modal contrai até o card (ou fade se o card sumiu).
 */
export async function runMetroSpatialClose(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  origin: MetroOriginSnapshot | null;
  content?: HTMLElement | null;
}): Promise<'metro' | 'fade'> {
  const { shell, backdrop, content } = opts;
  if (prefersMetroReducedMotion()) return 'fade';

  const live = opts.origin?.cardId ? captureBoardCardOrigin(opts.origin.cardId) : null;
  const target = live ?? opts.origin;
  if (!target) {
    // Fallback: fade simples.
    const ms = METRO_SPATIAL_MS;
    shell.style.transition = `opacity ${ms}ms ${METRO_SPATIAL_EASE_CLOSE}`;
    shell.style.opacity = '0';
    if (backdrop) {
      backdrop.style.transition = `opacity ${ms}ms ${METRO_SPATIAL_EASE_CLOSE}`;
      backdrop.style.opacity = '0';
    }
    await waitTransition(shell, ms);
    clearMetroInline(shell);
    if (backdrop) {
      backdrop.style.transition = '';
      backdrop.style.opacity = '';
    }
    return 'fade';
  }

  const first = shell.getBoundingClientRect();
  const sx = target.width / first.width;
  const sy = target.height / first.height;
  const dx = target.left - first.left;
  const dy = target.top - first.top;

  shell.classList.add('metro-spatial-shell');
  shell.style.willChange = 'transform, opacity, border-radius';
  shell.style.transformOrigin = 'top left';
  shell.style.overflow = 'hidden';
  shell.style.transition = 'none';
  shell.style.transform = 'translate(0px, 0px) scale(1, 1) rotateY(0deg)';
  if (content) {
    content.style.willChange = 'transform, opacity';
    content.style.transformOrigin = 'top left';
    content.style.transition = 'none';
    content.style.transform = 'scale(1, 1)';
    content.style.opacity = '1';
  }
  void shell.offsetWidth;

  const ease = METRO_SPATIAL_EASE_CLOSE;
  const ms = METRO_SPATIAL_MS;
  shell.style.transition = [
    `transform ${ms}ms ${ease}`,
    `border-radius ${ms}ms ${ease}`,
    `opacity ${ms}ms ${ease}`,
  ].join(', ');
  shell.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotateY(${METRO_SPATIAL_ROTATE_Y}deg)`;
  shell.style.borderRadius = target.borderRadius;
  shell.style.opacity = '0.92';

  if (content) {
    content.style.transition = [
      `transform ${ms}ms ${ease}`,
      `opacity ${Math.round(ms * 0.7)}ms ${ease}`,
    ].join(', ');
    content.style.transform = `scale(${1 / sx}, ${1 / sy})`;
    content.style.opacity = '0.2';
  }

  if (backdrop) {
    backdrop.style.transition = `opacity ${ms}ms ${ease}`;
    backdrop.style.opacity = '0';
  }

  await waitTransition(shell, ms);
  clearMetroInline(shell);
  shell.classList.remove('metro-spatial-shell');
  if (content) {
    content.style.transition = '';
    content.style.transform = '';
    content.style.transformOrigin = '';
    content.style.opacity = '';
    content.style.willChange = '';
  }
  if (backdrop) {
    backdrop.style.transition = '';
    backdrop.style.opacity = '';
    backdrop.style.willChange = '';
  }
  return 'metro';
}
