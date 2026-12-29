import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';
import { useBrowserBackLayer } from './BackNavigationContext';

type AnchoredHelpProps = {
  text: string;
  label?: string;
};

function placeHelp(anchor: DOMRect, width: number, height: number): React.CSSProperties {
  const gap = 6;
  let left = anchor.left;
  if (left + width > window.innerWidth - 8) left = anchor.right - width;
  left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
  let top = anchor.bottom + gap;
  let origin = 'top right';
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, anchor.top - gap - height);
    origin = 'bottom right';
  }
  return {
    position: 'fixed',
    top,
    left,
    width,
    zIndex: 240,
    transformOrigin: origin,
  };
}

/** Interrogação azul com janela ancorada — fecha no novo clique, fora, Esc ou voltar. */
export function AnchoredHelp({ text, label = 'Ajuda' }: AnchoredHelpProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);
  useBrowserBackLayer(open, close);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    const panel = panelRef.current;
    if (!btn) return;
    const width = Math.min(320, window.innerWidth - 16);
    const height = panel?.offsetHeight ?? 96;
    setStyle(placeHelp(btn.getBoundingClientRect(), width, height));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, text, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (panelRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="anchored-help-btn apple-press"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <CircleHelp className="anchored-help-btn__icon" strokeWidth={2.2} aria-hidden />
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              role="dialog"
              aria-label={label}
              className="anchored-help-pop"
              style={style}
            >
              <p>{text}</p>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
