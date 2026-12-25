import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { useDeviceTypeOptional } from '../ui/DeviceTypeContext';
import { RdaNativeFormActions } from '../rdaNative';

type DeliverConfirmModalProps = {
  open: boolean;
  message: string;
  titleId?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeliverConfirmModal({
  open,
  message,
  titleId = 'deliver-confirm-title',
  onCancel,
  onConfirm,
}: DeliverConfirmModalProps) {
  const { isDesktop } = useDeviceTypeOptional();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = () => document.querySelector<HTMLElement>(`[aria-labelledby="${titleId}"]`);
    const focusables = () => {
      const root = dialog();
      if (!root) return [];
      return [...root.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    };

    const frame = window.requestAnimationFrame(() => {
      const items = focusables();
      const confirmBtn = items.find((el) => el.textContent?.trim() === 'Entregar') ?? items[items.length - 1];
      confirmBtn?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button')) return;
        event.preventDefault();
        onConfirmRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, titleId]);

  if (!open) return null;

  if (isDesktop) {
    return (
      <ModalPortal onRequestClose={onCancel}>
        <div
          className="rda-native-overlay rda-native-overlay--deliver-confirm"
          role="presentation"
          onClick={onCancel}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="rda-native-modal"
            style={{ ['--rda-modal-width' as string]: '380px' }}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="rda-native-modal__header">
              <h2 id={titleId} className="rda-native-modal__title">
                Entregar
              </h2>
              <button type="button" className="rda-native-modal__close" onClick={onCancel} aria-label="Fechar">
                <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
              </button>
            </header>
            <div className="rda-native-modal__body">
              <p className="deliver-confirm-message">{message}</p>
            </div>
            <footer className="rda-native-modal__footer">
              <RdaNativeFormActions
                onCancel={onCancel}
                onSave={onConfirm}
                cancelLabel="Cancelar"
                saveLabel="Entregar"
              />
            </footer>
          </div>
        </div>
      </ModalPortal>
    );
  }

  return (
    <ModalPortal onRequestClose={onCancel}>
      <div className="deliver-confirm-touch-overlay" role="presentation" onClick={onCancel}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="deliver-confirm-touch"
          onClick={(event) => event.stopPropagation()}
        >
          <h2 id={titleId} className="deliver-confirm-touch__title">
            Entregar
          </h2>
          <p className="deliver-confirm-message">{message}</p>
          <div className="deliver-confirm-touch__actions">
            <button type="button" className="deliver-confirm-touch__cancel" onClick={onCancel}>
              Cancelar
            </button>
            <button type="button" className="deliver-confirm-touch__confirm" onClick={onConfirm}>
              Entregar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
