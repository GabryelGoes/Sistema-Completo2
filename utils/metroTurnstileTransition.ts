/** Metro Turnstile — rotação 3D estilo Windows Phone 8 (sem FLIP/scale). */

export const TURNSTILE_TOTAL_MS = 420;
export const TURNSTILE_CARD_OUT_MS = 240;
export const TURNSTILE_CARD_IN_MS = 240;
export const TURNSTILE_MODAL_IN_MS = 245;
export const TURNSTILE_MODAL_OUT_MS = 245;
export const TURNSTILE_MODAL_IN_DELAY_MS = 175;
export const TURNSTILE_CARD_STAGGER_MS = 19;
/** Limita a cascata para não estourar a duração total. */
export const TURNSTILE_MAX_STAGGER_STEPS = 8;

const CARD_OUT = 'metro-turnstile-card-out';
const CARD_IN = 'metro-turnstile-card-in';
const CARD_HIDDEN = 'metro-turnstile-card-hidden';
const BOARD_SCENE = 'metro-turnstile-board';

export function prefersTurnstileReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isElementVisible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const vh = window.innerHeight || 0;
  const vw = window.innerWidth || 0;
  return r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
}

function queryBoardCards(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-apple-board-card]')
  );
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

function clearCardTurnstileClasses(el: HTMLElement) {
  el.classList.remove(CARD_OUT, CARD_IN, CARD_HIDDEN);
  el.style.animationDelay = '';
  el.style.willChange = '';
}

export function clearAllTurnstileCardClasses() {
  for (const el of queryBoardCards()) clearCardTurnstileClasses(el);
  document.querySelectorAll(`.${BOARD_SCENE}`).forEach((n) => n.classList.remove(BOARD_SCENE));
}

function findBoardSceneRoot(originCardId: string): HTMLElement | null {
  const origin = document.querySelector<HTMLElement>(
    `[data-apple-board-card="${CSS.escape(originCardId)}"]`
  );
  if (!origin) {
    return (
      document.querySelector<HTMLElement>('[data-patio-board-root]') ??
      document.querySelector<HTMLElement>('.patio-board-hscroll')?.parentElement ??
      null
    );
  }
  return (
    (origin.closest('[data-patio-board-root]') as HTMLElement | null) ??
    (origin.closest('.patio-board-hscroll')?.parentElement as HTMLElement | null) ??
    (origin.parentElement as HTMLElement | null)
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Abertura: cards saem em cascata (origem primeiro); modal entra com delay.
 * Não altera dimensões do modal — só classes CSS de rotateY/opacity.
 */
export async function runMetroTurnstileOpen(opts: {
  originCardId: string;
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) return;

  const { originCardId, shell, backdrop } = opts;
  const scene = findBoardSceneRoot(originCardId);
  scene?.classList.add(BOARD_SCENE);

  const cards = orderedVisibleCards(originCardId, false);
  const maxSteps = Math.min(cards.length, TURNSTILE_MAX_STAGGER_STEPS + 1);

  for (let i = 0; i < cards.length; i++) {
    const el = cards[i];
    const step = Math.min(i, TURNSTILE_MAX_STAGGER_STEPS);
    clearCardTurnstileClasses(el);
    el.style.willChange = 'transform, opacity';
    el.style.animationDelay = `${step * TURNSTILE_CARD_STAGGER_MS}ms`;
    el.classList.add(CARD_OUT);
  }

  if (backdrop) {
    backdrop.classList.add('metro-turnstile-overlay');
  }
  shell.classList.remove('metro-turnstile-modal-out', 'animate-modal-wp-app', 'animate-modal-wp-app-out');
  shell.classList.add('metro-turnstile-modal-in');

  const cardCascadeMs =
    TURNSTILE_CARD_OUT_MS + Math.max(0, maxSteps - 1) * TURNSTILE_CARD_STAGGER_MS;
  const modalDoneMs = TURNSTILE_MODAL_IN_DELAY_MS + TURNSTILE_MODAL_IN_MS;
  await wait(Math.max(cardCascadeMs, modalDoneMs, TURNSTILE_TOTAL_MS));

  // Mantém cards ocultos atrás do modal.
  for (const el of cards) {
    el.classList.remove(CARD_OUT);
    el.classList.add(CARD_HIDDEN);
    el.style.animationDelay = '';
    el.style.willChange = '';
  }
  shell.classList.remove('metro-turnstile-modal-in');
  scene?.classList.remove(BOARD_SCENE);
}

/**
 * Fechamento: modal sai; cards voltam em cascata (origem por último).
 */
export async function runMetroTurnstileClose(opts: {
  originCardId: string | null;
  shell: HTMLElement;
  backdrop?: HTMLElement | null;
}): Promise<void> {
  if (prefersTurnstileReducedMotion()) {
    clearAllTurnstileCardClasses();
    return;
  }

  const { originCardId, shell, backdrop } = opts;
  const scene = originCardId ? findBoardSceneRoot(originCardId) : null;
  scene?.classList.add(BOARD_SCENE);

  shell.classList.remove('metro-turnstile-modal-in');
  shell.classList.add('metro-turnstile-modal-out');
  if (backdrop) backdrop.classList.add('metro-turnstile-overlay');

  // Cards começam a voltar um pouco após o modal iniciar a saída.
  await wait(90);

  const cards = originCardId
    ? orderedVisibleCards(originCardId, true)
    : queryBoardCards().filter(isElementVisible);

  for (let i = 0; i < cards.length; i++) {
    const el = cards[i];
    const step = Math.min(i, TURNSTILE_MAX_STAGGER_STEPS);
    clearCardTurnstileClasses(el);
    el.style.willChange = 'transform, opacity';
    el.style.animationDelay = `${step * TURNSTILE_CARD_STAGGER_MS}ms`;
    el.classList.add(CARD_IN);
  }

  const cardCascadeMs =
    TURNSTILE_CARD_IN_MS +
    Math.max(0, Math.min(cards.length, TURNSTILE_MAX_STAGGER_STEPS + 1) - 1) *
      TURNSTILE_CARD_STAGGER_MS;
  await wait(Math.max(TURNSTILE_MODAL_OUT_MS + 90, cardCascadeMs + 90, TURNSTILE_TOTAL_MS));

  clearAllTurnstileCardClasses();
  shell.classList.remove('metro-turnstile-modal-out');
  backdrop?.classList.remove('metro-turnstile-overlay');
  scene?.classList.remove(BOARD_SCENE);
}

export function boardCardExists(cardId: string): boolean {
  return !!document.querySelector(`[data-apple-board-card="${CSS.escape(cardId)}"]`);
}
