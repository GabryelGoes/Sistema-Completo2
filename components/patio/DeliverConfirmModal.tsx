import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { useDeviceTypeOptional } from '../ui/DeviceTypeContext';
import { RdaNativeFormActions } from '../rdaNative';

export type DeliverConfirmCopy = {
  title: string;
  message: string;
};

export function buildDeliverConfirmCopy(input: {
  unit: 'veículo' | 'peça';
  notApproved?: boolean;
}): DeliverConfirmCopy {
  const feminine = input.unit === 'peça';
  const noun = feminine ? 'esta peça' : 'este veículo';
  const title = input.notApproved
    ? `Entregar ${noun} não aprovad${feminine ? 'a' : 'o'}?`
    : `Entregar ${noun}?`;
  const message = feminine
    ? 'Ela será arquivada e irá para o histórico.'
    : 'Ele será arquivado e irá para o histórico.';
  return { title, message };
}

type DeliverConfirmModalProps = {
  open: boolean;
  title?: string;
  message: string;
  titleId?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeliverConfirmModal({
  open,
  title = 'Entregar?',
  message,
  titleId = 'deliver-confirm-title',
  onCancel,
  onConfirm,
}: DeliverConfirmModalProps) {
  const { isDesktop } = useDeviceTypeOptional();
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
              <RdaNativeFormActions
                onCancel={onCancel}
                onSave={onConfirm}
                cancelLabel="Cancelar"
                saveLabel="Entregar"
              />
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
