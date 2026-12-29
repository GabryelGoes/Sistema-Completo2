type TvAdminSwitchProps = {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
  tone?: 'default' | 'pin';
  compact?: boolean;
};

export function TvAdminSwitch({
  checked,
  onChange,
  label,
  disabled,
  tone = 'default',
  compact = false,
}: TvAdminSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`tv-admin-switch apple-press${checked ? ' is-on' : ''}${
        tone === 'pin' ? ' tv-admin-switch--pin' : ''
      }${compact ? ' is-compact' : ''}`}
    >
      <span className="tv-admin-switch__knob" />
    </button>
  );
}
