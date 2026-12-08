/**
 * Metro Turnstile — orquestração em duas fases sequenciais (WP8).
 * Perspectiva no próprio transform (sem alterar overflow do Kanban).
 */

export type TurnstileSpeed = 'normal' | 'smooth' | 'slow';

export type TurnstilePhase =
  | 'idle'
  | 'exiting-board'
  | 'entering-os'
  | 'os-open'
  | 'exiting-os'
  | 'entering-board';

export const TURNSTILE_DURATION_NORMAL = 420;
export const TURNSTILE_DURATION_SMOOTH = 750;
export const TURNSTILE_DURATION_SLOW = 1600;

/** Base 420ms — fase 1 (board out). */
export const TURNSTILE_PHASE1_CARD_MS = 168;
export const TURNSTILE_PHASE1_CASCADE_MS = 63;
export const TURNSTILE_PHASE1_TOTAL_MS = 231;
/** Base 420ms — fase 2 (OS in). */
export const TURNSTILE_PHASE2_OS_MS = 189;

const CARD_LAYER = 'metro-turnstile-card';
const CARD_HIDDEN = 'metro-turnstile-card-hidden';
const BOARD_HIDDEN = 'metro-turnstile-board-hidden';
const BACKDROP_CLEAR = 'metro-turnstile-backdrop-clear';
const BACKDROP_ACTIVE = 'metro-turnstile-overlay';
const SHELL_LAYER = 'metro-turnstile-shell';
const SHELL_HIDDEN = 'metro-turnstile-shell-hidden';
const COLUMN_SCENE = 'metro-turnstile-column';

const SPEED_STORAGE_KEY = 'metro-turnstile-speed';

/** Keyframes exatos — saída dos cards (perspectiva no transform). */
export const CARD_OUT: Keyframe[] = [
  {
    transform: 'perspective(700px) translateX(0) rotateY(0deg)',
    opacity: 1,
    offset: 0,
  },
  {
    transform: 'perspective(700px) translateX(0) rotateY(-10deg)',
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

/** Keyframes exatos — entrada da OS. */
export const OS_IN: Keyframe[] = [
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
    transform: 'perspective(1000px) translateX(0) rotateY(0deg)',
    opacity: 1,
    offset: 1,
  },
];

/** Saída da OS (fechamento). */
export const OS_OUT: Keyframe[] = [
  {
    transform: 'perspective(1000px) translateX(0) rotateY(0deg)',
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

type InlineSnapshot = {
  transform: string;
  opacity: string;
  willChange: string;
  pointerEvents: string;
};

const inlineSnapshots = new WeakMap<HTMLElement, InlineSnapshot>();
const trackedAnims = new Set<Animation>();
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

/** Escala proporções a partir da base 420ms. */
export function turnstileTiming(durationMs: number = getTurnstileDurationMs()) {
  const s = durationMs / TURNSTILE_DURATION_NORMAL;
  return {
    total: durationMs,
    card: TURNSTILE_PHASE1_CARD_MS * s,
    cascade: TURNSTILE_PHASE1_CASCADE_MS * s,
    phase1: TURNSTILE_PHASE1_TOTAL_MS * s,
    os: TURNSTILE_PHASE2_OS_MS * s,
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
  const clear = () => {
    trackedAnims.delete(anim);
  };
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

/** Cancela apenas animações criadas pelo Turnstile. */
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

function snapshotInline(el: HTMLElement) {
  if (inlineSnapshots.has(el)) return;
  inlineSnapshots.set(el, {
    transform: el.style.transform,
    opacity: el.style.opacity,
    willChange: el.style.willChange,
    pointerEvents: el.style.pointerEvents,
  });
}

function restoreInline(el: HTMLElement) {
  const snap = inlineSnapshots.get(el);
  if (!snap) {
    el.style.transform = '';
    el.style.opacity = '';
    el.style.willChange = '';
    el.style.pointerEvents = '';
    return;
  }
  el.style.transform = snap.transform;
  el.style.opacity = snap.opacity;
  el.style.willChange = snap.willChange;
  el.style.pointerEvents = snap.pointerEvents;
  inlineSnapshots.delete(el);
}

/** Finaliza uma animação nossa sem tocar em outras via getAnimations(). */
function commitTracked(anim: Animation, el: HTMLElement, final: { transform?: string; opacity?: string }) {
  try {
    anim.commitStyles?.();
  } catch {
    /* Safari antigo */
  }
  try {
    anim.cancel();
  } catch {
    /* ignore */
  }
  trackedAnims.delete(anim);
  if (final.transform !== undefined) el.style.transform = final.transform;
  if (final.opacity !== undefined) el.style.opacity = final.opacity;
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

/** Card visível na área do Kanban (não só na viewport). */
function isCardInKanbanView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return false;
  const clip = getKanbanClipRect();
  if (!clip) return true;
  return intersects(r, clip);
}

function queryBoardCards(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-apple-board-card]'));
}

function queryColumnHeaders(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-turnstile-column-header]')
  ).filter((el) => isCardInKanbanView(el) || el.getBoundingClientRect().width > 0);
}

function orderedVisibleCards(originCardId: string, originLast: boolean): HTMLElement[] {
  const cards = queryBoardCards().filter(isCardInKanbanView);
  cards.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    if (Math.abs(ra.top - rb.top) > 12) return ra.top - rb.top;
    return ra.left - rb.left;
  });
  const origin = cards.find((c) => c.getAttribute('data-apple-board-card') === originCardId);
  const rest = cards.filter((c) => c.getAttribute('data-apple-board-card') !== originCardId);
  if (!origin) {
    // Origem fora do clip (ex.: scroll) — ainda anima se existir no DOM.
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

function prepareCardLayer(el: HTMLElement) {
  snapshotInline(el);
  el.classList.add(CARD_LAYER);
  el.style.willChange = 'transform, opacity';
  el.style.pointerEvents = 'none';
}

function hideBoardVisually() {
  document.querySelectorAll<HTMLElement>('[data-patio-board-root]').forEach((el) => {
    el.classList.add(BOARD_HIDDEN);
  });
  for (const el of queryBoardCards()) {
    el.classList.add(CARD_HIDDEN);
  }
}

function showBoardVisually() {
  document.querySelectorAll(`.${BOARD_HIDDEN}`).forEach((el) => {
    el.classList.remove(BOARD_HIDDEN);
  });
}

function prepareColumns() {
  const cols = document.querySelectorAll<HTMLElement>(
    '[data-patio-kanban-column], [data-turnstile-column]'
  );
  cols.forEach((col) => col.classList.add(COLUMN_SCENE));
}

function clearColumns() {
  document.querySelectorAll(`.${COLUMN_SCENE}`).forEach((el) => {
    el.classList.remove(COLUMN_SCENE);
  });
}

function prepareShell(shell: HTMLElement) {
  snapshotInline(shell);
  shell.classList.add(SHELL_LAYER);
  shell.classList.remove(
    'animate-modal-wp-app',
    'animate-modal-wp-app-out',
    SHELL_HIDDEN
  );
  shell.style.willChange = 'transform, opacity';
}

export function clearAllTurnstileCardClasses() {
  cancelTurnstileAnimations();
  for (const el of queryBoardCards()) {
    el.classList.remove(CARD_LAYER, CARD_HIDDEN);
    restoreInline(el);
  }
  for (const h of document.querySelectorAll<HTMLElement>('[data-turnstile-column-header]')) {
    restoreInline(h);
  }
  document.querySelectorAll(`.${SHELL_LAYER}`).forEach((n) => {
    const el = n as HTMLElement;
    el.classList.remove(SHELL_LAYER, SHELL_HIDDEN);
    restoreInline(el);
  });
  document.querySelectorAll(`.${BACKDROP_ACTIVE}`).forEach((n) => {
    const el = n as HTMLElement;
    el.classList.remove(BACKDROP_ACTIVE, BACKDROP_CLEAR);
    el.style.backgroundColor = '';
    el.style.backdropFilter = '';
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      '';
  });
  showBoardVisually();
  clearColumns();
}

/**
 * Fase 1 — saída dos cards + cabeçalhos.
 * Deve ser chamada no clique, antes/independente da montagem da OS.
 */
export async function animateBoardOut(opts: {
  originCardId: string;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) return;

  cancelTurnstileAnimations();
  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  prepareColumns();

  const cards = orderedVisibleCards(opts.originCardId, false);
  const headers = queryColumnHeaders();

  const cardAnims = cards.map((el, i) => {
    el.classList.remove(CARD_HIDDEN);
    prepareCardLayer(el);
    return track(
      el.animate(CARD_OUT, {
        duration: t.card,
        delay: cascadeDelay(i, cards.length, t.cascade),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    );
  });

  const headerAnims = headers.map((el) => {
    snapshotInline(el);
    el.style.willChange = 'opacity';
    el.style.pointerEvents = 'none';
    return track(
      el.animate(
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
    );
  });

  await settleAll([...cardAnims, ...headerAnims]);
  if (gen !== generation) return;

  cardAnims.forEach((anim, i) => {
    const el = cards[i];
    if (!el) return;
    commitTracked(anim, el, {
      transform: 'perspective(700px) translateX(-70px) rotateY(-90deg)',
      opacity: '0',
    });
    el.classList.add(CARD_HIDDEN);
    el.style.willChange = '';
  });
  headerAnims.forEach((anim, i) => {
    const el = headers[i];
    if (!el) return;
    commitTracked(anim, el, { opacity: '0' });
    el.style.willChange = '';
  });

  hideBoardVisually();
  clearColumns();
}

/**
 * Fase 2 — entrada da OS (só após animateBoardOut).
 * Backdrop entra suavemente junto com a OS (não na fase 1).
 */
export async function animateServiceOrderIn(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) {
    opts.shell.classList.remove(SHELL_HIDDEN);
    opts.backdrop?.classList.remove(BACKDROP_CLEAR);
    return;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const { shell, backdrop } = opts;

  prepareShell(shell);
  shell.classList.remove(SHELL_HIDDEN);

  if (backdrop) {
    backdrop.classList.add(BACKDROP_ACTIVE);
    backdrop.classList.remove(BACKDROP_CLEAR);
    // Integra fundo na fase 2 (sem cobrir a saída dos cards).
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
    shell.animate(OS_IN, {
      duration: t.os,
      delay: 0,
      easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
      fill: 'both',
    })
  );

  await settle(modalAnim);
  if (gen !== generation) return;

  commitTracked(modalAnim, shell, {
    transform: 'none',
    opacity: '1',
  });
  shell.style.willChange = '';
  shell.style.pointerEvents = '';

  if (backdrop) {
    // Remove estilos WAAPI do backdrop e deixa as classes Tailwind.
    const bgAnims = Array.from(trackedAnims).filter((a) => {
      try {
        return (a.effect as KeyframeEffect | null)?.target === backdrop;
      } catch {
        return false;
      }
    });
    for (const a of bgAnims) {
      try {
        a.cancel();
      } catch {
        /* ignore */
      }
      trackedAnims.delete(a);
    }
    backdrop.style.backgroundColor = '';
    backdrop.style.backdropFilter = '';
    (backdrop.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      '';
  }
}

/**
 * Fechamento fase A — OS sai completamente.
 */
export async function animateServiceOrderOut(opts: {
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) {
    opts.shell.style.opacity = '0';
    return;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  const { shell, backdrop } = opts;

  prepareShell(shell);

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
    shell.animate(OS_OUT, {
      duration: t.os,
      easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
      fill: 'forwards',
    })
  );

  await settle(modalAnim);
  if (gen !== generation) return;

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
}

/**
 * Fechamento fase B — cards voltam (origem por último).
 * Keyframes = CARD_OUT invertidos (offsets espelhados).
 */
export async function animateBoardIn(opts: {
  originCardId: string | null;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) {
    clearAllTurnstileCardClasses();
    return;
  }

  const gen = generation;
  const t = turnstileTiming(opts.durationMs ?? getTurnstileDurationMs());
  prepareColumns();
  showBoardVisually();

  const cards = opts.originCardId
    ? orderedVisibleCards(opts.originCardId, true)
    : queryBoardCards().filter(isCardInKanbanView);
  const headers = queryColumnHeaders();
  const cardIn = invertTurnstileKeyframes(CARD_OUT);

  // Evita flash: estado inicial = final do CARD_OUT antes de animar.
  for (const el of cards) {
    el.classList.remove(CARD_HIDDEN);
    prepareCardLayer(el);
    el.style.transform = 'perspective(700px) translateX(-70px) rotateY(-90deg)';
    el.style.opacity = '0';
  }
  for (const h of headers) {
    snapshotInline(h);
    h.style.opacity = '0';
    h.style.willChange = 'opacity';
  }

  // Força reflow para o estado inicial pintar antes da animação.
  void document.body.offsetHeight;

  const cardAnims = cards.map((el, i) =>
    track(
      el.animate(cardIn, {
        duration: t.card,
        delay: cascadeDelay(i, cards.length, t.cascade),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    )
  );

  const headerAnims = headers.map((el) =>
    track(
      el.animate(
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
  if (gen !== generation) return;

  cardAnims.forEach((anim, i) => {
    const el = cards[i];
    if (!el) return;
    commitTracked(anim, el, {});
    el.classList.remove(CARD_LAYER, CARD_HIDDEN);
    restoreInline(el);
  });
  headerAnims.forEach((anim, i) => {
    const el = headers[i];
    if (!el) return;
    commitTracked(anim, el, {});
    restoreInline(el);
  });

  clearColumns();
}

export function boardCardExists(cardId: string): boolean {
  return !!document.querySelector(`[data-apple-board-card="${CSS.escape(cardId)}"]`);
}

export function waitForElement(
  getEl: () => HTMLElement | null,
  timeoutMs = 500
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
