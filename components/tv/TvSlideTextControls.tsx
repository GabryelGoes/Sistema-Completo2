import React from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Minus, Plus } from 'lucide-react';
import {
  TV_BODY_FONT_MAX,
  TV_BODY_FONT_MIN,
  TV_TITLE_FONT_MAX,
  TV_TITLE_FONT_MIN,
  type TvTextAlign,
} from '../../utils/tvSlideLayout';

const ALIGN_OPTIONS: { value: TvTextAlign; label: string; Icon: typeof AlignLeft }[] = [
  { value: 'left', label: 'Alinhar à esquerda', Icon: AlignLeft },
  { value: 'center', label: 'Centralizar', Icon: AlignCenter },
  { value: 'right', label: 'Alinhar à direita', Icon: AlignRight },
  { value: 'justify', label: 'Justificar', Icon: AlignJustify },
];

function SizeStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="tv-admin-size">
      <p className="tv-admin-label">{label}</p>
      <div className="tv-admin-stepper">
        <button
          type="button"
          className="tv-admin-stepper__btn apple-press"
          aria-label={`Diminuir ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 2))}
        >
          <Minus />
        </button>
        <span className="tv-admin-size__value" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          className="tv-admin-stepper__btn apple-press"
          aria-label={`Aumentar ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 2))}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

export function TvSlideTextControls({
  textAlign,
  titleFontSize,
  bodyFontSize,
  showBodySize,
  onAlignChange,
  onTitleSizeChange,
  onBodySizeChange,
}: {
  textAlign: TvTextAlign;
  titleFontSize: number;
  bodyFontSize: number;
  showBodySize: boolean;
  onAlignChange: (align: TvTextAlign) => void;
  onTitleSizeChange: (size: number) => void;
  onBodySizeChange: (size: number) => void;
}) {
  return (
    <div className="tv-admin-stack tv-admin-stack--tight">
      <div>
        <p className="tv-admin-label">Alinhamento</p>
        <div className="tv-admin-align" role="group" aria-label="Alinhamento do texto">
          {ALIGN_OPTIONS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              className={`tv-admin-align__btn apple-press${textAlign === value ? ' is-on' : ''}`}
              aria-label={label}
              aria-pressed={textAlign === value}
              title={label}
              onClick={() => onAlignChange(value)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className="tv-admin-grid-2">
        <SizeStepper
          label="Tamanho do título"
          value={titleFontSize}
          min={TV_TITLE_FONT_MIN}
          max={TV_TITLE_FONT_MAX}
          onChange={onTitleSizeChange}
        />
        {showBodySize ? (
          <SizeStepper
            label="Tamanho do texto"
            value={bodyFontSize}
            min={TV_BODY_FONT_MIN}
            max={TV_BODY_FONT_MAX}
            onChange={onBodySizeChange}
          />
        ) : null}
      </div>
    </div>
  );
}
