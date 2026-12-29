import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, MoreHorizontal, Printer, RefreshCw, Settings2 } from 'lucide-react';
import { useBrowserBackLayer } from '../ui/BackNavigationContext';
import { DynamicPill } from '../ui/DynamicPill';

type ReportsActionsMenuProps = {
  loading: boolean;
  ordersReady: boolean;
  settingsOpen: boolean;
  onPrintAll: () => void;
  onPdfFull: () => void;
  onRefresh: () => void;
  onToggleSettings: () => void;
};

function placeMenu(anchor: DOMRect, width: number, height: number): React.CSSProperties {
  const gap = 6;
  let left = anchor.right - width;
  left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
  let top = anchor.bottom + gap;
  if (top + height > window.innerHeight - 8) {
    top = Math.max(8, anchor.top - gap - height);
  }
  return {
    position: 'fixed',
    top,
    left,
    width,
    zIndex: 240,
    transformOrigin: 'top right',
  };
}

export function ReportsActionsMenu({
  loading,
  ordersReady,
  settingsOpen,
  onPrintAll,
  onPdfFull,
  onRefresh,
  onToggleSettings,
}: ReportsActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});
  const exportDisabled = loading || !ordersReady;

  const close = useCallback(() => setOpen(false), []);
  useBrowserBackLayer(open, close);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    const menu = menuRef.current;
    if (!btn) return;
    const width = Math.min(232, window.innerWidth - 16);
    const height = menu?.offsetHeight ?? 188;
    setStyle(placeMenu(btn.getBoundingClientRect(), width, height));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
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

  const run = (fn: () => void) => {
    close();
    fn();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="reports-more-btn apple-press"
        aria-label="Mais ações do relatório"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="h-5 w-5" strokeWidth={2.2} aria-hidden />
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div ref={menuRef} role="menu" className="reports-pop reports-actions-menu" style={style}>
              <button
                type="button"
                role="menuitem"
                className="reports-actions-menu__item apple-press"
                disabled={exportDisabled}
                title="Abre o relatório completo para impressão ou «Salvar como PDF»"
                onClick={() => run(onPrintAll)}
              >
                <Printer className="h-4 w-4" aria-hidden />
                Imprimir tudo
              </button>
              <button
                type="button"
                role="menuitem"
                className="reports-actions-menu__item apple-press"
                disabled={exportDisabled}
                onClick={() => run(onPdfFull)}
              >
                <FileText className="h-4 w-4" aria-hidden />
                PDF completo
              </button>
              <button
                type="button"
                role="menuitem"
                className="reports-actions-menu__item apple-press"
                disabled={loading}
                onClick={() => run(onRefresh)}
              >
                {loading ? <DynamicPill size="compact" /> : <RefreshCw className="h-4 w-4" aria-hidden />}
                Atualizar
              </button>
              <button
                type="button"
                role="menuitem"
                className="reports-actions-menu__item apple-press"
                aria-pressed={settingsOpen}
                onClick={() => run(onToggleSettings)}
              >
                <Settings2 className="h-4 w-4" aria-hidden />
                Configurações
              </button>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
