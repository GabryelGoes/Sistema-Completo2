import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from './ModalPortal';
import { useDesktopShellLayout } from './DesktopShellContext';
import { RdaNativeButton } from '../rdaNative';

type SystemConfirmModalProps = {
  open: boolean;
  title: string;
  message: string;
  titleId?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmação pequena do sistema: RDA Native no PC, alerta Apple no tablet/celular. */
export function SystemConfirmModal({
  open,
  title,
  message,
  titleId = 'system-confirm-title',
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  onCancel,
  onConfirm,
}: SystemConfirmModalProps) {
  const isDesktopShell = useDesktopShellLayout();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;
  const messageId = `${titleId}-message`;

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
      const cancelBtn = items.find((el) => el.textContent?.trim() === cancelLabel) ?? items[0];
      cancelBtn?.focus();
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
  }, [open, titleId, cancelLabel]);

  if (!open) return null;

  if (isDesktopShell) {
    return (
      <ModalPortal onRequestClose={onCancel}>
        <div
          className="rda-native-overlay rda-native-overlay--deliver-confirm"
          role="presentation"
          onClick={onCancel}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={messageId}
            className="deliver-confirm-alert"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="deliver-confirm-alert__top">
              <h2 id={titleId} className="deliver-confirm-alert__title">
                {title}
              </h2>
              <button type="button" className="rda-native-modal__close" onClick={onCancel} aria-label="Fechar">
                <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
              </button>
            </div>
            <p id={messageId} className="deliver-confirm-alert__message">
              {message}
            </p>
            <div className="deliver-confirm-alert__actions">
              <div className="rda-native-form-actions">
                <RdaNativeButton variant="secondary" formSized onClick={onCancel}>
                  {cancelLabel}
                </RdaNativeButton>
                <RdaNativeButton variant={danger ? 'danger' : 'primary'} formSized onClick={onConfirm}>
                  {confirmLabel}
                </RdaNativeButton>
              </div>
            </div>
          </div>
        </div>
      </ModalPortal>
    );
  }

  return (
    <ModalPortal onRequestClose={onCancel}>
      <div className="deliver-confirm-touch-overlay" role="presentation" onClick={onCancel}>
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={messageId}
          className="deliver-confirm-touch"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="deliver-confirm-touch__copy">
            <h2 id={titleId} className="deliver-confirm-touch__title">
              {title}
            </h2>
            <p id={messageId} className="deliver-confirm-message">
              {message}
            </p>
          </div>
          <div className="deliver-confirm-touch__actions">
            <button type="button" className="deliver-confirm-touch__cancel" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button
              type="button"
              className={`deliver-confirm-touch__confirm${danger ? ' deliver-confirm-touch__confirm--danger' : ''}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
