/**
 * Metro Turnstile — motor visual com TurnstileTransitionLayer.
 * Anima clones DOM fixos, fora do Kanban/scroll/DnD. Fases sequenciais rígidas.
 */

export type TurnstileSpeed = 'normal' | 'smooth' | 'slow';

export type TurnstilePhase =
  | 'idle'
  | 'exiting-board'
  | 'entering-os'
  | 'os-open'
  | 'exiting-os'
  | 'entering-board';

/** Base total abertura = 360 (fase1) + 200 (OS) = 560ms. */
export const TURNSTILE_DURATION_NORMAL = 560;
export const TURNSTILE_DURATION_SMOOTH = 1000;
export const TURNSTILE_DURATION_SLOW = 2000;

export const TURNSTILE_PHASE1_CARD_MS = 240;
export const TURNSTILE_PHASE1_CASCADE_MS = 120;
export const TURNSTILE_PHASE1_TOTAL_MS = 360;
export const TURNSTILE_PHASE2_OS_MS = 200;
export const TURNSTILE_STAGGER_REF_MS = 24;

const SPEED_STORAGE_KEY = 'metro-turnstile-speed';
const LAYER_CLASS = 'turnstile-transition-layer';
const CLONE_CLASS = 'turnstile-transition-clone';
const HEADER_CLONE_CLASS = 'turnstile-transition-header-clone';
const ORIGIN_HIDDEN = 'turnstile-origin-hidden';
const SHELL_LAYER = 'metro-turnstile-shell';
const SHELL_HIDDEN = 'metro-turnstile-shell-hidden';
const BACKDROP_ACTIVE = 'metro-turnstile-overlay';
const BACKDROP_CLEAR = 'metro-turnstile-backdrop-clear';

export const CARD_OUTGOING: Keyframe[] = [
  {
    transform: 'perspective(700px) translateX(0px) rotateY(0deg)',
    opacity: 1,
    offset: 0,
  },
  {
    transform: 'perspective(700px) translateX(0px) rotateY(-10deg)',
    opacity: 1,
    offset: 0.16,
  },
  {
    transform: 'perspective(700px) translateX(-25px) rotateY(-65deg)',
    opacity: 0.9,
    offset: 0.65,
  },
  {
    transform: 'perspective(700px) translateX(-70px) rotateY(-90deg)',
    opacity: 0,
    offset: 1,
  },
];

export const OS_INCOMING: Keyframe[] = [
  {
    transform: 'perspective(1000px) translateX(60px) rotateY(85deg)',
    opacity: 0,
    offset: 0,
  },
  {
    transform: 'perspective(1000px) translateX(30px) rotateY(60deg)',
    opacity: 0.7,
    offset: 0.25,
  },
  {
    transform: 'perspective(1000px) translateX(0px) rotateY(0deg)',
    opacity: 1,
    offset: 1,
  },
];

export const OS_OUTGOING: Keyframe[] = [
  {
    transform: 'perspective(1000px) translateX(0px) rotateY(0deg)',
    opacity: 1,
    offset: 0,
  },
  {
    transform: 'perspective(1000px) translateX(35px) rotateY(50deg)',
    opacity: 0.8,
    offset: 0.65,
  },
  {
    transform: 'perspective(1000px) translateX(60px) rotateY(90deg)',
    opacity: 0,
    offset: 1,
  },
];

type OriginRecord = {
  el: HTMLElement;
  prevVisibility: string;
  prevPointerEvents: string;
  prevTransition: string;
};

type CloneRecord = {
  id: string;
  origin: HTMLElement;
  clone: HTMLElement;
  rect: DOMRect;
};

export type TurnstileTransitionLayer = {
  root: HTMLElement;
  clones: CloneRecord[];
  headerClones: CloneRecord[];
  destroy: () => void;
};

const trackedAnims = new Set<Animation>();
const hiddenOrigins = new Set<HTMLElement>();
const originSnapshots = new WeakMap<HTMLElement, OriginRecord>();
let activeLayer: TurnstileTransitionLayer | null = null;
let generation = 0;

export function prefersTurnstileReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getTurnstileSpeed(): TurnstileSpeed {
  if (typeof window === 'undefined') return 'normal';
  try {
    const v = window.localStorage.getItem(SPEED_STORAGE_KEY);
    if (v === 'smooth' || v === 'slow' || v === 'normal') return v;
  } catch {
    /* ignore */
  }
  return 'normal';
}

export function setTurnstileSpeed(speed: TurnstileSpeed) {
  try {
    window.localStorage.setItem(SPEED_STORAGE_KEY, speed);
  } catch {
    /* ignore */
  }
}

export function getTurnstileDurationMs(speed: TurnstileSpeed = getTurnstileSpeed()): number {
  if (speed === 'smooth') return TURNSTILE_DURATION_SMOOTH;
  if (speed === 'slow') return TURNSTILE_DURATION_SLOW;
  return TURNSTILE_DURATION_NORMAL;
}

export function turnstileTiming(durationMs: number = getTurnstileDurationMs()) {
  const s = durationMs / TURNSTILE_DURATION_NORMAL;
  return {
    total: durationMs,
    card: TURNSTILE_PHASE1_CARD_MS * s,
    cascade: TURNSTILE_PHASE1_CASCADE_MS * s,
    phase1: TURNSTILE_PHASE1_TOTAL_MS * s,
    os: TURNSTILE_PHASE2_OS_MS * s,
    staggerRef: TURNSTILE_STAGGER_REF_MS * s,
  };
}

export function invertTurnstileKeyframes(frames: Keyframe[]): Keyframe[] {
  return frames
    .map((f) => ({
      ...f,
      offset: 1 - (typeof f.offset === 'number' ? f.offset : 0),
    }))
    .sort(
      (a, b) =>
        (typeof a.offset === 'number' ? a.offset : 0) -
        (typeof b.offset === 'number' ? b.offset : 0)
    );
}

function track(anim: Animation): Animation {
  trackedAnims.add(anim);
  const clear = () => trackedAnims.delete(anim);
  anim.finished.then(clear, clear);
  return anim;
}

async function settle(anim: Animation): Promise<void> {
  try {
    await anim.finished;
  } catch {
    /* cancelado */
  }
}

async function settleAll(anims: Animation[]): Promise<void> {
  await Promise.all(anims.map(settle));
}

export function cancelTurnstileAnimations() {
  generation += 1;
  const list = Array.from(trackedAnims);
  trackedAnims.clear();
  for (const a of list) {
    try {
      a.cancel();
    } catch {
      /* ignore */
    }
  }
}

function commitTracked(
  anim: Animation,
  el: HTMLElement,
  final?: { transform?: string; opacity?: string }
) {
  try {
    anim.commitStyles?.();
  } catch {
    /* ignore */
  }
  try {
    anim.cancel();
  } catch {
    /* ignore */
  }
  trackedAnims.delete(anim);
  if (final?.transform !== undefined) el.style.transform = final.transform;
  if (final?.opacity !== undefined) el.style.opacity = final.opacity;
}

function getKanbanClipRect(): DOMRect | null {
  const scroll =
    document.querySelector<HTMLElement>('.patio-board-hscroll') ??
    document.querySelector<HTMLElement>('[data-patio-board-root]');
  return scroll?.getBoundingClientRect() ?? null;
}

function intersects(a: DOMRect, b: DOMRect): boolean {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

function isInKanbanView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return false;
  const clip = getKanbanClipRect();
  if (!clip) return true;
  return intersects(r, clip);
}

function queryVisibleCards(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-apple-board-card]')).filter(
    isInKanbanView
  );
}

function queryVisibleHeaders(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-turnstile-column-header]')
  ).filter(isInKanbanView);
}

function orderedCards(originCardId: string, originLast: boolean): HTMLElement[] {
  const cards = queryVisibleCards();
  cards.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    if (Math.abs(ra.top - rb.top) > 12) return ra.top - rb.top;
    return ra.left - rb.left;
  });
  const origin = cards.find((c) => c.getAttribute('data-apple-board-card') === originCardId);
  const rest = cards.filter((c) => c.getAttribute('data-apple-board-card') !== originCardId);
  if (!origin) {
    const originEl = document.querySelector<HTMLElement>(
      `[data-apple-board-card="${CSS.escape(originCardId)}"]`
    );
    if (originEl && !originLast) return [originEl, ...cards];
    if (originEl && originLast) return [...cards, originEl];
    return cards;
  }
  return originLast ? [...rest, origin] : [origin, ...rest];
}

function cascadeDelay(index: number, count: number, cascadeMs: number): number {
  if (count <= 1 || cascadeMs <= 0) return 0;
  return (index / (count - 1)) * cascadeMs;
}

/** Clone DOM leve: sem IDs, sem handlers, sem interação. */
function createVisualClone(source: HTMLElement): HTMLElement {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  clone.removeAttribute('data-apple-board-card');
  clone.removeAttribute('data-turnstile-column-header');
  clone.querySelectorAll('[data-apple-board-card]').forEach((n) => {
    n.removeAttribute('data-apple-board-card');
  });

  const neutralize = (node: Element) => {
    if (!(node instanceof HTMLElement)) return;
    node.removeAttribute('onclick');
    node.removeAttribute('onpointerdown');
    node.removeAttribute('onmousedown');
    node.tabIndex = -1;
    node.style.pointerEvents = 'none';
    if (
      node instanceof HTMLButtonElement ||
      node instanceof HTMLInputElement ||
      node instanceof HTMLTextAreaElement ||
      node instanceof HTMLSelectElement
    ) {
      node.disabled = true;
    }
    if (node instanceof HTMLAnchorElement) {
      node.removeAttribute('href');
    }
  };
  neutralize(clone);
  clone.querySelectorAll('*').forEach(neutralize);

  clone.style.pointerEvents = 'none';
  clone.style.margin = '0';
  clone.style.maxWidth = 'none';
  clone.style.position = 'relative';
  clone.style.width = '100%';
  clone.style.height = '100%';
  clone.style.boxSizing = 'border-box';
  return clone;
}

function hideOrigin(el: HTMLElement) {
  if (hiddenOrigins.has(el)) return;
  originSnapshots.set(el, {
    el,
    prevVisibility: el.style.visibility,
    prevPointerEvents: el.style.pointerEvents,
    prevTransition: el.style.transition,
  });
  el.classList.add(ORIGIN_HIDDEN);
  el.style.visibility = 'hidden';
  el.style.pointerEvents = 'none';
  el.style.transition = 'none';
  hiddenOrigins.add(el);
}

function restoreOrigin(el: HTMLElement) {
  const snap = originSnapshots.get(el);
  el.classList.remove(ORIGIN_HIDDEN);
  if (snap) {
    el.style.visibility = snap.prevVisibility;
    el.style.pointerEvents = snap.prevPointerEvents;
    el.style.transition = snap.prevTransition;
    originSnapshots.delete(el);
  } else {
    el.style.visibility = '';
    el.style.pointerEvents = '';
    el.style.transition = '';
  }
  hiddenOrigins.delete(el);
}

function restoreAllOrigins() {
  for (const el of Array.from(hiddenOrigins)) {
    restoreOrigin(el);
  }
}

function destroyLayer(layer: TurnstileTransitionLayer | null) {
  if (!layer) return;
  try {
    layer.root.remove();
  } catch {
    /* ignore */
  }
  if (activeLayer === layer) activeLayer = null;
}

/** Monta a camada fixa com clones nas coordenadas reais. */
export function createTurnstileTransitionLayer(
  originCardId: string,
  originLast: boolean
): TurnstileTransitionLayer {
  destroyLayer(activeLayer);

  const root = document.createElement('div');
  root.className = LAYER_CLASS;
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:245',
    'pointer-events:none',
    'overflow:visible',
    'contain:strict',
  ].join(';');

  const cards = orderedCards(originCardId, originLast);
  const headers = queryVisibleHeaders();
  const clones: CloneRecord[] = [];
  const headerClones: CloneRecord[] = [];

  // Captura rects primeiro (antes de qualquer hide).
  const cardRects = cards.map((el) => ({ el, rect: el.getBoundingClientRect() }));
  const headerRects = headers.map((el) => ({ el, rect: el.getBoundingClientRect() }));

  for (const { el, rect } of cardRects) {
    const wrap = document.createElement('div');
    wrap.className = CLONE_CLASS;
    wrap.style.cssText = [
      'position:fixed',
      `left:${rect.left}px`,
      `top:${rect.top}px`,
      `width:${rect.width}px`,
      `height:${rect.height}px`,
      'transform-origin:left center',
      'backface-visibility:hidden',
      '-webkit-backface-visibility:hidden',
      'transform-style:preserve-3d',
      '-webkit-transform-style:preserve-3d',
      'will-change:transform,opacity',
      'pointer-events:none',
      'overflow:hidden',
    ].join(';');
    const visual = createVisualClone(el);
    wrap.appendChild(visual);
    root.appendChild(wrap);
    clones.push({
      id: el.getAttribute('data-apple-board-card') || '',
      origin: el,
      clone: wrap,
      rect,
    });
  }

  for (const { el, rect } of headerRects) {
    const wrap = document.createElement('div');
    wrap.className = HEADER_CLONE_CLASS;
    wrap.style.cssText = [
      'position:fixed',
      `left:${rect.left}px`,
      `top:${rect.top}px`,
      `width:${rect.width}px`,
      `height:${rect.height}px`,
      'will-change:opacity',
      'pointer-events:none',
      'overflow:hidden',
    ].join(';');
    wrap.appendChild(createVisualClone(el));
    root.appendChild(wrap);
    headerClones.push({ id: '', origin: el, clone: wrap, rect });
  }

  document.body.appendChild(root);

  // Só após a camada estar no DOM: oculta originais sem desmontar.
  requestAnimationFrame(() => {
    for (const c of clones) hideOrigin(c.origin);
    for (const h of headerClones) hideOrigin(h.origin);
  });

  // Sync hide no mesmo frame após append para evitar flash (dupla via rAF + imediato).
  for (const c of clones) hideOrigin(c.origin);
  for (const h of headerClones) hideOrigin(h.origin);

  const layer: TurnstileTransitionLayer = {
    root,
    clones,
    headerClones,
    destroy: () => destroyLayer(layer),
  };
  activeLayer = layer;
  return layer;
}

/**
 * Fase 1 — Turnstile dos cards na camada independente.
 * Barreira: Promise.all(animation.finished) de cards + cabeçalhos.
 */
export async function animateBoardOut(opts: {
  originCardId: string;
  durationMs?: number;
}): Promise<boolean> {
  if (prefersTurnstileReducedMotion()) return true;

  cancelTurnstileAnimations();
  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const layer = createTurnstileTransitionLayer(opts.originCardId, false);

  const cardAnims = layer.clones.map((rec, i) =>
    track(
      rec.clone.animate(CARD_OUTGOING, {
        duration: t.card,
        delay: cascadeDelay(i, layer.clones.length, t.cascade),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    )
  );

  const headerAnims = layer.headerClones.map((rec) =>
    track(
      rec.clone.animate(
        [
          { opacity: 1, offset: 0 },
          { opacity: 0, offset: 1 },
        ],
        {
          duration: t.phase1,
          easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
          fill: 'forwards',
        }
      )
    )
  );

  await settleAll([...cardAnims, ...headerAnims]);
  if (gen !== generation) {
    destroyLayer(layer);
    return false;
  }

  // Originais permanecem ocultos; remove a camada temporária.
  destroyLayer(layer);
  return true;
}

export async function animateServiceOrderIn(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<boolean> {
  if (prefersTurnstileReducedMotion()) {
    opts.shell.classList.remove(SHELL_HIDDEN);
    opts.backdrop?.classList.remove(BACKDROP_CLEAR);
    return true;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const { shell, backdrop } = opts;

  shell.classList.add(SHELL_LAYER);
  shell.classList.remove(SHELL_HIDDEN, 'animate-modal-wp-app', 'animate-modal-wp-app-out');
  shell.style.willChange = 'transform, opacity';
  shell.style.transformOrigin = 'left center';
  shell.style.backfaceVisibility = 'hidden';

  if (backdrop) {
    backdrop.classList.add(BACKDROP_ACTIVE);
    backdrop.classList.remove(BACKDROP_CLEAR);
    track(
      backdrop.animate(
        [
          {
            backgroundColor: 'rgba(0,0,0,0)',
            backdropFilter: 'blur(0px)',
            webkitBackdropFilter: 'blur(0px)',
          } as Keyframe,
          {
            backgroundColor: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(2px)',
            webkitBackdropFilter: 'blur(2px)',
          } as Keyframe,
        ],
        {
          duration: t.os,
          easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
          fill: 'forwards',
        }
      )
    );
  }

  const modalAnim = track(
    shell.animate(OS_INCOMING, {
      duration: t.os,
      easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
      fill: 'both',
    })
  );

  await settle(modalAnim);
  if (gen !== generation) return false;

  commitTracked(modalAnim, shell, { transform: 'none', opacity: '1' });
  shell.style.willChange = '';
  shell.style.pointerEvents = '';

  if (backdrop) {
    for (const a of Array.from(trackedAnims)) {
      try {
        if ((a.effect as KeyframeEffect | null)?.target === backdrop) {
          a.cancel();
          trackedAnims.delete(a);
        }
      } catch {
        /* ignore */
      }
    }
    backdrop.style.backgroundColor = '';
    backdrop.style.backdropFilter = '';
    (backdrop.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      '';
  }
  return true;
}

export async function animateServiceOrderOut(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<boolean> {
  if (prefersTurnstileReducedMotion()) {
    opts.shell.style.opacity = '0';
    return true;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const { shell, backdrop } = opts;

  shell.classList.add(SHELL_LAYER);
  shell.style.willChange = 'transform, opacity';
  shell.style.transformOrigin = 'left center';
  shell.style.backfaceVisibility = 'hidden';

  if (backdrop) {
    backdrop.classList.add(BACKDROP_ACTIVE);
    track(
      backdrop.animate(
        [
          {
            backgroundColor: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(2px)',
            webkitBackdropFilter: 'blur(2px)',
          } as Keyframe,
          {
            backgroundColor: 'rgba(0,0,0,0)',
            backdropFilter: 'blur(0px)',
            webkitBackdropFilter: 'blur(0px)',
          } as Keyframe,
        ],
        {
          duration: t.os,
          easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
          fill: 'forwards',
        }
      )
    );
  }

  const modalAnim = track(
    shell.animate(OS_OUTGOING, {
      duration: t.os,
      easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
      fill: 'forwards',
    })
  );

  await settle(modalAnim);
  if (gen !== generation) return false;

  commitTracked(modalAnim, shell, {
    transform: 'perspective(1000px) translateX(60px) rotateY(90deg)',
    opacity: '0',
  });
  shell.classList.add(SHELL_HIDDEN);
  shell.style.pointerEvents = 'none';
  shell.style.willChange = '';

  if (backdrop) {
    backdrop.classList.add(BACKDROP_CLEAR);
    backdrop.style.backgroundColor = '';
    backdrop.style.backdropFilter = '';
    (backdrop.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      '';
  }
  return true;
}

/**
 * Fase retorno — clones na camada; origem por último; restaura originais sem flash.
 */
export async function animateBoardIn(opts: {
  originCardId: string | null;
  durationMs?: number;
}): Promise<boolean> {
  if (prefersTurnstileReducedMotion()) {
    clearAllTurnstileCardClasses();
    return true;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const originId = opts.originCardId || '';

  // Temporariamente restaura visibility nos originais só para medir/clonar,
  // depois re-oculta — evita rects zerados.
  const previouslyHidden = Array.from(hiddenOrigins);
  for (const el of previouslyHidden) {
    el.style.visibility = 'hidden'; // mantém hidden mas garante no layout
  }

  const layer = createTurnstileTransitionLayer(originId, true);
  const cardIn = invertTurnstileKeyframes(CARD_OUTGOING);

  // Estado inicial = fim do CARD_OUT (sem flash).
  for (const rec of layer.clones) {
    rec.clone.style.transform = 'perspective(700px) translateX(-70px) rotateY(-90deg)';
    rec.clone.style.opacity = '0';
  }
  for (const rec of layer.headerClones) {
    rec.clone.style.opacity = '0';
  }
  void layer.root.offsetHeight;

  const cardAnims = layer.clones.map((rec, i) =>
    track(
      rec.clone.animate(cardIn, {
        duration: t.card,
        delay: cascadeDelay(i, layer.clones.length, t.cascade),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    )
  );

  const headerAnims = layer.headerClones.map((rec) =>
    track(
      rec.clone.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 1 },
        ],
        {
          duration: t.phase1,
          easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
          fill: 'forwards',
        }
      )
    )
  );

  await settleAll([...cardAnims, ...headerAnims]);
  if (gen !== generation) {
    destroyLayer(layer);
    restoreAllOrigins();
    return false;
  }

  // Restaura originais ANTES de remover clones (mesma pintura).
  for (const rec of layer.clones) restoreOrigin(rec.origin);
  for (const rec of layer.headerClones) restoreOrigin(rec.origin);
  restoreAllOrigins();
  destroyLayer(layer);
  return true;
}

export function clearAllTurnstileCardClasses() {
  cancelTurnstileAnimations();
  destroyLayer(activeLayer);
  restoreAllOrigins();
  document.querySelectorAll(`.${SHELL_LAYER}`).forEach((n) => {
    const el = n as HTMLElement;
    el.classList.remove(SHELL_LAYER, SHELL_HIDDEN);
    el.style.transform = '';
    el.style.opacity = '';
    el.style.willChange = '';
    el.style.pointerEvents = '';
  });
  document.querySelectorAll(`.${BACKDROP_ACTIVE}`).forEach((n) => {
    const el = n as HTMLElement;
    el.classList.remove(BACKDROP_ACTIVE, BACKDROP_CLEAR);
    el.style.backgroundColor = '';
    el.style.backdropFilter = '';
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      '';
  });
  document.querySelectorAll(`.${LAYER_CLASS}`).forEach((n) => n.remove());
}

export function boardCardExists(cardId: string): boolean {
  return !!document.querySelector(`[data-apple-board-card="${CSS.escape(cardId)}"]`);
}

export function waitForElement(
  getEl: () => HTMLElement | null,
  timeoutMs = 800
): Promise<HTMLElement | null> {
  const existing = getEl();
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      const el = getEl();
      if (el) {
        resolve(el);
        return;
      }
      if (performance.now() - start > timeoutMs) {
        resolve(null);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
