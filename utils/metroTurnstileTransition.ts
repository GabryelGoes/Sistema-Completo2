/** Metro Turnstile — WP8 fiel (WAAPI, perspectiva por coluna, sem FLIP/scale). */

export type TurnstileSpeed = 'normal' | 'smooth' | 'slow';

export const TURNSTILE_DURATION_NORMAL = 420;
export const TURNSTILE_DURATION_SMOOTH = 750;
export const TURNSTILE_DURATION_SLOW = 1600;

const COLUMN_SCENE = 'metro-turnstile-column';
const CARD_LAYER = 'metro-turnstile-card';
const CARD_HIDDEN = 'metro-turnstile-card-hidden';
const BACKDROP_CLEAR = 'metro-turnstile-backdrop-clear';
const BACKDROP_ACTIVE = 'metro-turnstile-overlay';
const SHELL_LAYER = 'metro-turnstile-shell';

const SPEED_STORAGE_KEY = 'metro-turnstile-speed';

/** Keyframes exatos do protótipo (saída dos cards). */
export const TURNSTILE_OUTGOING: Keyframe[] = [
  { transform: 'translateX(0) rotateY(0)', opacity: 1, offset: 0 },
  { transform: 'translateX(0) rotateY(-10deg)', opacity: 1, offset: 0.16 },
  { transform: 'translateX(-25px) rotateY(-65deg)', opacity: 0.9, offset: 0.65 },
  { transform: 'translateX(-70px) rotateY(-90deg)', opacity: 0, offset: 1 },
];

/** Keyframes exatos do protótipo (entrada do modal). */
export const TURNSTILE_INCOMING: Keyframe[] = [
  { transform: 'translateX(60px) rotateY(85deg)', opacity: 0, offset: 0 },
  { transform: 'translateX(30px) rotateY(60deg)', opacity: 0.7, offset: 0.25 },
  { transform: 'translateX(0) rotateY(0)', opacity: 1, offset: 1 },
];

/** Saída do modal (fechamento). */
export const TURNSTILE_MODAL_OUTGOING: Keyframe[] = [
  { transform: 'translateX(0) rotateY(0)', opacity: 1, offset: 0 },
  { transform: 'translateX(35px) rotateY(50deg)', opacity: 0.8, offset: 0.65 },
  { transform: 'translateX(60px) rotateY(90deg)', opacity: 0, offset: 1 },
];

let activeAnimations: Animation[] = [];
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

/** Inverte keyframes de saída (offsets espelhados) para o retorno dos cards. */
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
  activeAnimations.push(anim);
  return anim;
}

async function settle(anim: Animation): Promise<void> {
  try {
    await anim.finished;
  } catch {
    /* cancelado / aborted */
  }
}

async function settleAll(anims: Animation[]): Promise<void> {
  await Promise.all(anims.map(settle));
}

export function cancelTurnstileAnimations() {
  generation += 1;
  const list = activeAnimations.splice(0, activeAnimations.length);
  for (const a of list) {
    try {
      a.cancel();
    } catch {
      /* ignore */
    }
  }
}

function isElementVisible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  return r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
}

function queryBoardCards(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-apple-board-card]'));
}

function queryColumns(): HTMLElement[] {
  const cols = Array.from(
    document.querySelectorAll<HTMLElement>('[data-patio-kanban-column], [data-turnstile-column]')
  );
  if (cols.length) return cols;
  // Fallback lista / layouts sem coluna: raiz do quadro
  const root = document.querySelector<HTMLElement>('[data-patio-board-root]');
  return root ? [root] : [];
}

function queryColumnHeaders(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-turnstile-column-header]')
  ).filter(isElementVisible);
}

/** Ordena cards visíveis: origem primeiro (abertura) ou origem por último (fechamento). */
function orderedVisibleCards(originCardId: string, originLast: boolean): HTMLElement[] {
  const cards = queryBoardCards().filter(isElementVisible);
  cards.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    if (Math.abs(ra.top - rb.top) > 12) return ra.top - rb.top;
    return ra.left - rb.left;
  });
  const origin = cards.find((c) => c.getAttribute('data-apple-board-card') === originCardId);
  const rest = cards.filter((c) => c.getAttribute('data-apple-board-card') !== originCardId);
  if (!origin) return cards;
  return originLast ? [...rest, origin] : [origin, ...rest];
}

function prepareCardLayer(el: HTMLElement) {
  el.classList.add(CARD_LAYER);
  el.style.willChange = 'transform, opacity';
}

function clearCardLayer(el: HTMLElement) {
  el.classList.remove(CARD_LAYER, CARD_HIDDEN);
  el.style.willChange = '';
  el.style.transform = '';
  el.style.opacity = '';
}

const OVERFLOW_UNLOCK = 'metro-turnstile-overflow-visible';

function unlockBoardOverflow() {
  document.querySelectorAll<HTMLElement>('.patio-board-hscroll, [data-patio-board-root]').forEach((el) => {
    el.classList.add(OVERFLOW_UNLOCK);
  });
}

function restoreBoardOverflow() {
  document.querySelectorAll(`.${OVERFLOW_UNLOCK}`).forEach((el) => {
    el.classList.remove(OVERFLOW_UNLOCK);
  });
}

function prepareColumns() {
  unlockBoardOverflow();
  for (const col of queryColumns()) {
    col.classList.add(COLUMN_SCENE);
  }
}

function clearColumns() {
  for (const col of queryColumns()) {
    col.classList.remove(COLUMN_SCENE);
  }
  restoreBoardOverflow();
}

function prepareShell(shell: HTMLElement) {
  shell.classList.add(SHELL_LAYER);
  shell.classList.remove(
    'metro-turnstile-modal-in',
    'metro-turnstile-modal-out',
    'animate-modal-wp-app',
    'animate-modal-wp-app-out'
  );
  shell.style.willChange = 'transform, opacity';
}

function clearShell(shell: HTMLElement) {
  shell.classList.remove(SHELL_LAYER);
  shell.style.willChange = '';
  shell.style.transform = '';
  shell.style.opacity = '';
}

function prepareBackdrop(backdrop: HTMLElement | null | undefined, clear: boolean) {
  if (!backdrop) return;
  backdrop.classList.add(BACKDROP_ACTIVE);
  if (clear) backdrop.classList.add(BACKDROP_CLEAR);
  else backdrop.classList.remove(BACKDROP_CLEAR);
}

function clearBackdrop(backdrop: HTMLElement | null | undefined) {
  if (!backdrop) return;
  backdrop.classList.remove(BACKDROP_ACTIVE, BACKDROP_CLEAR);
  backdrop.style.backgroundColor = '';
  backdrop.style.backdropFilter = '';
  (backdrop.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
    '';
  backdrop.style.opacity = '';
}

export function clearAllTurnstileCardClasses() {
  cancelTurnstileAnimations();
  for (const el of queryBoardCards()) clearCardLayer(el);
  for (const h of document.querySelectorAll<HTMLElement>('[data-turnstile-column-header]')) {
    h.style.opacity = '';
    h.style.willChange = '';
  }
  clearColumns();
  document.querySelectorAll(`.${SHELL_LAYER}`).forEach((n) => {
    clearShell(n as HTMLElement);
  });
  document.querySelectorAll(`.${BACKDROP_ACTIVE}`).forEach((n) => {
    clearBackdrop(n as HTMLElement);
  });
}

function cardStaggerDelay(duration: number, index: number): number {
  return Math.min(duration * 0.045 * index, duration * 0.38);
}

/**
 * Abertura: cards saem em cascata (origem primeiro); modal entra com delay.
 * Perspectiva 700px nas colunas; backdrop transparente até o modal assentar.
 */
export async function runMetroTurnstileOpen(opts: {
  originCardId: string;
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) return;

  cancelTurnstileAnimations();
  const gen = generation;
  const duration = opts.durationMs ?? getTurnstileDurationMs();
  const { originCardId, shell, backdrop } = opts;

  prepareColumns();
  prepareShell(shell);
  // Cards visíveis durante a saída — sem blur/escurecimento prematuro.
  prepareBackdrop(backdrop, true);

  const cards = orderedVisibleCards(originCardId, false);
  const headers = queryColumnHeaders();

  const cardAnims = cards.map((el, i) => {
    prepareCardLayer(el);
    el.classList.remove(CARD_HIDDEN);
    return track(
      el.animate(TURNSTILE_OUTGOING, {
        duration: duration * 0.57,
        delay: cardStaggerDelay(duration, i),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    );
  });

  const headerAnims = headers.map((el) => {
    el.style.willChange = 'opacity';
    return track(
      el.animate(
        [
          { opacity: 1, offset: 0 },
          { opacity: 0, offset: 1 },
        ],
        {
          duration: duration * 0.6,
          easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
          fill: 'forwards',
        }
      )
    );
  });

  const modalAnim = track(
    shell.animate(TURNSTILE_INCOMING, {
      duration: duration * 0.58,
      delay: duration * 0.42,
      easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
      fill: 'both',
    })
  );

  await settleAll([...cardAnims, ...headerAnims, modalAnim]);
  if (gen !== generation) return;

  // Mantém cards/headers ocultos atrás do modal.
  for (const el of cards) {
    el.getAnimations().forEach((a) => a.commitStyles?.());
    el.classList.add(CARD_HIDDEN);
    el.style.willChange = '';
  }
  for (const h of headers) {
    h.getAnimations().forEach((a) => a.commitStyles?.());
    h.style.opacity = '0';
    h.style.willChange = '';
  }

  modalAnim.commitStyles?.();
  shell.style.transform = 'none';
  shell.style.opacity = '1';
  shell.style.willChange = '';

  // Restabelece blur/escurecimento só depois do modal assentar (sem animar opacity do overlay,
  // que também afetaria o shell filho).
  if (backdrop) {
    backdrop.classList.remove(BACKDROP_CLEAR);
  }

  clearColumns();
}

/**
 * Fechamento: modal sai; cards voltam com keyframes invertidos (origem por último).
 */
export async function runMetroTurnstileClose(opts: {
  originCardId: string | null;
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
  durationMs?: number;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) {
    clearAllTurnstileCardClasses();
    return;
  }

  cancelTurnstileAnimations();
  const gen = generation;
  const duration = opts.durationMs ?? getTurnstileDurationMs();
  const { originCardId, shell, backdrop } = opts;

  prepareColumns();
  prepareShell(shell);
  // Durante o fechamento, backdrop limpo para ver a cascata de retorno.
  prepareBackdrop(backdrop, true);

  const modalAnim = track(
    shell.animate(TURNSTILE_MODAL_OUTGOING, {
      duration: duration * 0.58,
      delay: 0,
      easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
      fill: 'forwards',
    })
  );

  const cards = originCardId
    ? orderedVisibleCards(originCardId, true)
    : queryBoardCards().filter(isElementVisible);
  const headers = queryColumnHeaders();
  const cardReturn = invertTurnstileKeyframes(TURNSTILE_OUTGOING);

  // Cards iniciam após o modal começar a sair (sobreposição parcial).
  const cardBaseDelay = duration * 0.12;
  const cardAnims = cards.map((el, i) => {
    el.classList.remove(CARD_HIDDEN);
    prepareCardLayer(el);
    return track(
      el.animate(cardReturn, {
        duration: duration * 0.57,
        delay: cardBaseDelay + cardStaggerDelay(duration, i),
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards',
      })
    );
  });

  const headerAnims = headers.map((el) => {
    el.style.willChange = 'opacity';
    return track(
      el.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 1 },
        ],
        {
          duration: duration * 0.6,
          delay: cardBaseDelay,
          easing: 'cubic-bezier(0.12, 0.75, 0.2, 1)',
          fill: 'forwards',
        }
      )
    );
  });

  await settleAll([modalAnim, ...cardAnims, ...headerAnims]);
  if (gen !== generation) return;

  // Modal permanece oculto — evita flash de 1 frame antes do unmount.
  modalAnim.commitStyles?.();
  shell.style.opacity = '0';
  shell.style.pointerEvents = 'none';
  shell.style.willChange = '';

  for (const el of cards) {
    el.getAnimations().forEach((a) => {
      try {
        a.cancel();
      } catch {
        /* ignore */
      }
    });
    clearCardLayer(el);
  }
  for (const h of headers) {
    h.getAnimations().forEach((a) => {
      try {
        a.cancel();
      } catch {
        /* ignore */
      }
    });
    h.style.opacity = '';
    h.style.willChange = '';
  }

  clearColumns();
  clearBackdrop(backdrop);
  // Mantém shell em opacity 0 até o React desmontar.
}

export function boardCardExists(cardId: string): boolean {
  return !!document.querySelector(`[data-apple-board-card="${CSS.escape(cardId)}"]`);
}
