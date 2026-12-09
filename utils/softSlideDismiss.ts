/**
 * Soft Slide — saída horizontal suave de banners.
 * Keyframes: soft-slide-out (280ms). Reorganização FLIP dos demais a partir de 35% (98ms), 182ms.
 * Só anima transform/opacity nos cartões restantes (sem layout thrash perceptível).
 */

export const SOFT_SLIDE_OUT_MS = 280;
/** 35% da animação de saída — início do colapso / reflow dos demais. */
export const SOFT_SLIDE_REORG_DELAY_MS = Math.round(SOFT_SLIDE_OUT_MS * 0.35);
export const SOFT_SLIDE_REORG_MS = 182;
export const SOFT_SLIDE_REORG_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const SLOT_GAP_PX = 12; // gap-3 do stack

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

/** Dois frames: garante paint/compositor antes de iniciar a animação. */
async function afterLayout(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

function forceReflow(el: HTMLElement): void {
  void el.offsetHeight;
}

function collectFollowingSlots(slot: HTMLElement, explicit?: HTMLElement[]): HTMLElement[] {
  if (explicit && explicit.length > 0) {
    return explicit.filter((el) => el.isConnected && el !== slot);
  }
  const out: HTMLElement[] = [];
  let el = slot.nextElementSibling as HTMLElement | null;
  while (el) {
    if (el.classList?.contains('banner-soft-slide-slot')) out.push(el);
    el = el.nextElementSibling as HTMLElement | null;
  }
  return out;
}

function clearInlineMotion(el: HTMLElement): void {
  el.style.transition = '';
  el.style.transform = '';
  el.style.willChange = '';
}

/**
 * FLIP vertical nos slots abaixo: sobem com transform (compositor), sem salto.
 */
async function flipSlotsUp(followers: HTMLElement[], mutateLayout: () => void): Promise<void> {
  if (followers.length === 0) {
    mutateLayout();
    return;
  }

  const firstTops = followers.map((el) => el.getBoundingClientRect().top);
  mutateLayout();
  forceReflow(followers[0]!);

  const lastTops = followers.map((el) => el.getBoundingClientRect().top);

  const animated: HTMLElement[] = [];
  followers.forEach((el, i) => {
    const dy = firstTops[i]! - lastTops[i]!;
    if (Math.abs(dy) < 0.5) return;
    el.style.transition = 'none';
    el.style.transform = `translate3d(0, ${dy}px, 0)`;
    el.style.willChange = 'transform';
    animated.push(el);
  });

  if (animated.length === 0) return;

  forceReflow(animated[0]!);
  await nextFrame();

  await Promise.all(
    animated.map(
      (el) =>
        new Promise<void>((resolve) => {
          const done = () => {
            el.removeEventListener('transitionend', onEnd);
            clearInlineMotion(el);
            resolve();
          };
          const onEnd = (ev: TransitionEvent) => {
            if (ev.target !== el || ev.propertyName !== 'transform') return;
            done();
          };
          el.addEventListener('transitionend', onEnd);
          el.style.transition = `transform ${SOFT_SLIDE_REORG_MS}ms ${SOFT_SLIDE_REORG_EASE}`;
          el.style.transform = 'translate3d(0, 0, 0)';
          window.setTimeout(done, SOFT_SLIDE_REORG_MS + 48);
        })
    )
  );
}

export type SoftSlideDismissOptions = {
  /** Slot externo (reserva altura / colapsa no reflow). */
  slot: HTMLElement;
  /** Card interno que desliza para a direita. */
  card: HTMLElement;
  /** gap vertical do stack (px) — cancelado no colapso para evitar salto. */
  gapPx?: number;
  /** Slots abaixo (para FLIP); se omitido, descobre via DOM. */
  followingSlots?: HTMLElement[];
};

/**
 * Anima um banner com Soft Slide e sobe os demais com FLIP.
 * Resolve quando a saída + reorganização terminaram (ou imediatamente se reduced-motion).
 */
export async function softSlideDismissOne(opts: SoftSlideDismissOptions): Promise<void> {
  const { slot, card, gapPx = SLOT_GAP_PX, followingSlots } = opts;

  if (prefersReducedMotion()) {
    slot.style.height = '0';
    slot.style.marginBottom = `-${gapPx}px`;
    slot.style.overflow = 'hidden';
    slot.style.opacity = '0';
    card.style.opacity = '0';
    return;
  }

  const height = Math.max(slot.getBoundingClientRect().height, card.getBoundingClientRect().height);
  const followers = collectFollowingSlots(slot, followingSlots);

  // Tira o card do fluxo para o colapso não clipar o Soft Slide.
  slot.style.position = 'relative';
  slot.style.overflow = 'visible';
  slot.style.height = `${height}px`;
  slot.style.marginBottom = '0px';
  slot.style.flexShrink = '0';
  card.style.position = 'absolute';
  card.style.left = '0';
  card.style.right = '0';
  card.style.top = '0';
  card.style.width = '100%';
  card.style.zIndex = '2';
  forceReflow(slot);
  await afterLayout();

  card.classList.add('banner-soft-slide-out');

  await wait(SOFT_SLIDE_REORG_DELAY_MS);

  const collapse = () => {
    slot.classList.add('banner-soft-slide-slot-collapsing');
    slot.style.height = '0px';
    slot.style.marginBottom = `-${gapPx}px`;
    // overflow visible: o card em absolute continua deslizando sem ser cortado
    slot.style.overflow = 'visible';
  };

  const flipPromise = flipSlotsUp(followers, collapse);
  const remainingOut = Math.max(0, SOFT_SLIDE_OUT_MS - SOFT_SLIDE_REORG_DELAY_MS);
  await Promise.all([flipPromise, wait(remainingOut)]);
}

export type SoftSlideDismissManyOptions = {
  entries: SoftSlideDismissOptions[];
  /** Atraso entre cada card no “Limpar todas”. */
  staggerMs?: number;
};

/** Soft Slide em vários banners (ex.: Limpar todas), com stagger leve. */
export async function softSlideDismissMany(opts: SoftSlideDismissManyOptions): Promise<void> {
  const { entries, staggerMs = 40 } = opts;
  if (entries.length === 0) return;

  if (prefersReducedMotion()) {
    for (const entry of entries) {
      entry.slot.style.height = '0';
      entry.slot.style.marginBottom = `-${entry.gapPx ?? SLOT_GAP_PX}px`;
      entry.slot.style.overflow = 'hidden';
      entry.slot.style.opacity = '0';
      entry.card.style.opacity = '0';
    }
    return;
  }

  // Em lote: cada um desliza; o FLIP só no último espaço evita corrida de layout.
  await Promise.all(
    entries.map((entry, index) =>
      (async () => {
        if (index > 0 && staggerMs > 0) await wait(index * staggerMs);
        const following =
          entry.followingSlots ??
          entries.slice(index + 1).map((e) => e.slot);
        await softSlideDismissOne({ ...entry, followingSlots: following });
      })()
    )
  );
}
