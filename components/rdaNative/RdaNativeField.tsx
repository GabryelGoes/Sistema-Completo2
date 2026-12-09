import React from 'react';

export type RdaNativeFieldProps = {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
};

export function RdaNativeField({ label, htmlFor, children, className = '' }: RdaNativeFieldProps) {
  return (
    <div className={`rda-native-field${className ? ` ${className}` : ''}`}>
      <label className="rda-native-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

export type RdaNativeInputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const RdaNativeInput = React.forwardRef<HTMLInputElement, RdaNativeInputProps>(
  function RdaNativeInput({ className = '', ...rest }, ref) {
    return <input ref={ref} className={`rda-native-input${className ? ` ${className}` : ''}`} {...rest} />;
  }
);

export type RdaNativeTextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const RdaNativeTextarea = React.forwardRef<HTMLTextAreaElement, RdaNativeTextareaProps>(
  function RdaNativeTextarea({ className = '', ...rest }, ref) {
    return (
      <textarea ref={ref} className={`rda-native-textarea${className ? ` ${className}` : ''}`} {...rest} />
    );
  }
);

export type RdaNativeSelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const RdaNativeSelect = React.forwardRef<HTMLSelectElement, RdaNativeSelectProps>(
  function RdaNativeSelect({ className = '', children, ...rest }, ref) {
    return (
      <select ref={ref} className={`rda-native-select${className ? ` ${className}` : ''}`} {...rest}>
        {children}
      </select>
    );
  }
);

export function RdaNativeFieldGroup({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`rda-native-field-group${className ? ` ${className}` : ''}`}>{children}</div>;
}

export function RdaNativeSection({
  title,
  subtitle,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rda-native-section${className ? ` ${className}` : ''}`}>
      {title ? <h3 className="rda-native-section__title">{title}</h3> : null}
      {subtitle ? <p className="rda-native-section__subtitle">{subtitle}</p> : null}
      {children}
    </section>
  );
}
