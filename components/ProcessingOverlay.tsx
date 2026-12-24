import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { ProcessingStatus } from '../types';
import { DynamicPill } from './ui/DynamicPill';
import { ModalPortal } from './ui/ModalPortal';

interface ProcessingOverlayProps {
  status: ProcessingStatus;
  onClose: () => void;
}

export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({ status, onClose }) => {
  if (status.step === 'idle') return null;

  const isProcessing = ['analyzing', 'searching', 'updating', 'creating'].includes(status.step);
  const isSuccess = status.step === 'success';
  const isError = status.step === 'error';
  const canClose = isSuccess || isError;

  const title = status.message
    ? status.message
    : (status.step === 'analyzing' && 'Consultando IA...') ||
      (status.step === 'searching' && 'Buscando Trello...') ||
      (status.step === 'updating' && 'Atualizando Card...') ||
      (status.step === 'creating' && 'Criando Registro...') ||
      (status.step === 'success' && 'Concluído') ||
      (status.step === 'error' && 'Erro');

  return (
    <ModalPortal
      forceBody
      manageBackLayer={canClose}
      onRequestClose={canClose ? onClose : undefined}
    >
      <div
        data-no-snapshot=""
        className="fixed inset-0 z-[220] flex items-center justify-center bg-black/25 px-4 backdrop-blur-md animate-modal-backdrop dark:bg-black/40"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-live="polite"
          aria-busy={isProcessing}
          className="w-[min(100%,19rem)] rounded-[17px] border border-[var(--rda-separator)] bg-[var(--rda-surface)] px-5 py-5 text-center text-[var(--rda-text)] shadow-[0_18px_48px_-20px_rgba(0,0,0,0.35)] animate-modal-sheet"
        >
          <div className="mb-3 flex justify-center">
            {isProcessing && <DynamicPill size="default" />}
            {isSuccess && <CheckCircle2 className="h-8 w-8 text-green-500" />}
            {isError && <AlertCircle className="h-8 w-8 text-red-500" />}
          </div>

          <p className="text-[15px] font-semibold leading-snug tracking-tight">
            {title}
          </p>

          {!status.message && isProcessing && (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--rda-text-secondary)]">
              Processando sua solicitação com segurança.
            </p>
          )}

          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex h-[34px] min-w-[108px] items-center justify-center rounded-[8px] bg-[var(--rda-action)] px-4 text-[13px] font-semibold text-white"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};
