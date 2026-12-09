import React from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal';
import { useBrowserBackLayer } from '../ui/BackNavigationContext';

export type RdaNativeModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  titleId?: string;
  /** Largura alvo em px (padrão 780). */
  width?: number;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** z-index do overlay (classe Tailwind ou inline via style no CSS já fixa 280). */
  className?: string;
  bodyClassName?: string;
  /** Quando true, clicar no backdrop fecha. */
  closeOnBackdrop?: boolean;
};

export function RdaNativeModal({
  open,
  onClose,
  title,
  titleId = 'rda-native-modal-title',
  width = 780,
  children,
  footer,
  className = '',
  bodyClassName = '',
  closeOnBackdrop = true,
}: RdaNativeModalProps) {
  useBrowserBackLayer(open, onClose);

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className={`rda-native-overlay${className ? ` ${className}` : ''}`}
        role="presentation"
        onClick={closeOnBackdrop ? onClose : undefined}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="rda-native-modal"
          style={{ ['--rda-modal-width' as string]: `${width}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <header className="rda-native-modal__header">
            <h2 id={titleId} className="rda-native-modal__title">
              {title}
            </h2>
            <button type="button" className="rda-native-modal__close" onClick={onClose} aria-label="Fechar">
              <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
            </button>
          </header>
          <div className={`rda-native-modal__body${bodyClassName ? ` ${bodyClassName}` : ''}`}>{children}</div>
          {footer ? <footer className="rda-native-modal__footer">{footer}</footer> : null}
        </div>
      </div>
    </ModalPortal>
  );
}

export function RdaNativeModalHeader({
  title,
  titleId,
  onClose,
}: {
  title: string;
  titleId?: string;
  onClose: () => void;
}) {
  return (
    <header className="rda-native-modal__header">
      <h2 id={titleId} className="rda-native-modal__title">
        {title}
      </h2>
      <button type="button" className="rda-native-modal__close" onClick={onClose} aria-label="Fechar">
        <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
      </button>
    </header>
  );
}

export function RdaNativeModalBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`rda-native-modal__body${className ? ` ${className}` : ''}`}>{children}</div>;
}

export function RdaNativeModalFooter({ children }: { children: React.ReactNode }) {
  return <footer className="rda-native-modal__footer">{children}</footer>;
}
