/**
 * Soft Slide — saída horizontal suave de banners (substitui Genie só nos banners de tela).
 * Keyframes: soft-slide-out (280ms). Reorganização dos demais: a partir de 35% (98ms), 182ms.
 */

export const SOFT_SLIDE_OUT_MS = 280;
/** 35% da animação de saída — início do colapso / reflow dos demais. */
export const SOFT_SLIDE_REORG_DELAY_MS = Math.round(SOFT_SLIDE_OUT_MS * 0.35);
export const SOFT_SLIDE_REORG_MS = 182;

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

function forceReflow(el: HTMLElement): void {
  void el.offsetHeight;
}

export type SoftSlideDismissOptions = {
  /** Slot externo (reserva altura / colapsa no reflow). */
  slot: HTMLElement;
  /** Card interno que desliza para a direita. */
  card: HTMLElement;
  /** gap vertical do stack (px) — cancelado no colapso para evitar salto. */
  gapPx?: number;
};

/**
 * Anima um banner com Soft Slide e colapsa o espaço para os demais subirem.
 * Resolve quando a saída + reorganização terminaram (ou imediatamente se reduced-motion).
 */
export async function softSlideDismissOne(opts: SoftSlideDismissOptions): Promise<void> {
  const { slot, card, gapPx = SLOT_GAP_PX } = opts;

  if (prefersReducedMotion()) {
    slot.style.height = '0';
    slot.style.marginBottom = `-${gapPx}px`;
    slot.style.overflow = 'hidden';
    slot.style.opacity = '0';
    card.style.opacity = '0';
    return;
  }

  const height = Math.max(slot.getBoundingClientRect().height, card.getBoundingClientRect().height);

  slot.style.overflow = 'hidden';
  slot.style.height = `${height}px`;
  slot.style.marginBottom = '0px';
  slot.style.flexShrink = '0';
  forceReflow(slot);

  card.classList.add('banner-soft-slide-out');

  await wait(SOFT_SLIDE_REORG_DELAY_MS);

  slot.classList.add('banner-soft-slide-slot-collapsing');
  slot.style.height = '0px';
  slot.style.marginBottom = `-${gapPx}px`;
  slot.style.opacity = '0';

  const remainingOut = Math.max(0, SOFT_SLIDE_OUT_MS - SOFT_SLIDE_REORG_DELAY_MS);
  await wait(Math.max(remainingOut, SOFT_SLIDE_REORG_MS));
}

export type SoftSlideDismissManyOptions = {
  entries: SoftSlideDismissOptions[];
  /** Atraso entre cada card no “Limpar todas”. */
  staggerMs?: number;
};

/** Soft Slide em vários banners (ex.: Limpar todas), com stagger leve. */
export async function softSlideDismissMany(opts: SoftSlideDismissManyOptions): Promise<void> {
  const { entries, staggerMs = 36 } = opts;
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

  await Promise.all(
    entries.map((entry, index) =>
      (async () => {
        if (index > 0 && staggerMs > 0) await wait(index * staggerMs);
        await softSlideDismissOne(entry);
      })()
    )
  );
}
