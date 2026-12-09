import React from 'react';
import { RdaNativeButton } from './RdaNativeButton';

export type RdaNativeFormActionsProps = {
  onCancel: () => void;
  onSave: () => void;
  cancelLabel?: string;
  saveLabel?: string;
  saving?: boolean;
  saveDisabled?: boolean;
  cancelDisabled?: boolean;
  saveContent?: React.ReactNode;
};

export function RdaNativeFormActions({
  onCancel,
  onSave,
  cancelLabel = 'Cancelar',
  saveLabel = 'Salvar',
  saving = false,
  saveDisabled = false,
  cancelDisabled = false,
  saveContent,
}: RdaNativeFormActionsProps) {
  return (
    <div className="rda-native-form-actions">
      <RdaNativeButton
        variant="secondary"
        formSized
        onClick={onCancel}
        disabled={cancelDisabled || saving}
      >
        {cancelLabel}
      </RdaNativeButton>
      <RdaNativeButton
        variant="primary"
        formSized
        onClick={onSave}
        disabled={saveDisabled || saving}
        aria-busy={saving || undefined}
      >
        {saveContent ?? saveLabel}
      </RdaNativeButton>
    </div>
  );
}
