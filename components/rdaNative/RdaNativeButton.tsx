import React from 'react';

export type RdaNativeButtonVariant = 'primary' | 'secondary' | 'danger';

export type RdaNativeButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'formAction'> & {
  variant?: RdaNativeButtonVariant;
  /** Largura/altura fixas 108×34 (Cancelar / Salvar). */
  formSized?: boolean;
};

const variantClass: Record<RdaNativeButtonVariant, string> = {
  primary: 'rda-native-btn--primary',
  secondary: 'rda-native-btn--secondary',
  danger: 'rda-native-btn--danger',
};

export function RdaNativeButton({
  variant = 'secondary',
  formSized = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: RdaNativeButtonProps) {
  return (
    <button
      type={type}
      className={`rda-native-btn ${variantClass[variant]}${formSized ? ' rda-native-btn--form' : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </button>
  );
}
