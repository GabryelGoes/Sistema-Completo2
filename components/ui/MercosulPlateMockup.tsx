import React from 'react';
import { BrazilFlagIcon } from './BrazilFlagIcon';

export type MercosulPlateMockupSize =
  | 'list'
  | 'card'
  | 'cardCompact'
  | 'cardGrid'
  | 'modal'
  | 'modalPc'
  | 'modalTablet'
  | 'modalMobile';

/**
 * Miniatura da placa Mercosul BR (400×130 mm).
 * Cantos retos, faixa azul oficial, tipografia condensada e bandeira realista.
 */
export function MercosulPlateMockup(props: {
  plate: string;
  blurPlates?: boolean;
  size: MercosulPlateMockupSize;
  selectable?: boolean;
  /**
   * `garantia`: faixa vermelha com texto GARANTIA (no lugar de BRASIL).
   * Usado no histórico / lista touch quando a OS é de garantia.
   */
  bandMode?: 'brasil' | 'garantia';
}) {
  const { plate, blurPlates = false, size, selectable = false, bandMode = 'brasil' } = props;
  const display = (plate || '—').trim() || '—';
  const isGarantiaBand = bandMode === 'garantia';

  const isList = size === 'list';
  const isCompact = size === 'cardCompact';
  const isCardGrid = size === 'cardGrid';
  const isModal = size === 'modal';
  const isModalPc = size === 'modalPc';
  const isModalTablet = size === 'modalTablet';
  const isModalMobile = size === 'modalMobile';

  const w = isList
    ? 'w-[88px]'
    : isCompact
      ? 'w-[118px]'
      : isCardGrid
        ? 'w-[132px] sm:w-[140px]'
        : isModalMobile
          ? 'w-[112px]'
          : isModalTablet
            ? 'w-[148px]'
            : isModalPc
              ? 'w-[144px] xl:w-[156px]'
              : isModal
                ? 'w-[176px] sm:w-[196px]'
                : 'w-[148px] sm:w-[160px]';

  const bandText = isList
    ? 'text-[4.5px] tracking-[0.18em]'
    : isCompact
      ? 'text-[5px] tracking-[0.2em]'
      : isCardGrid
        ? 'text-[6.5px] tracking-[0.22em] sm:text-[7px]'
        : isModalMobile
          ? 'text-[6.5px] tracking-[0.2em]'
          : isModalTablet
            ? 'text-[8px] tracking-[0.22em]'
            : isModalPc
              ? 'text-[7px] tracking-[0.22em] xl:text-[7.5px]'
              : 'text-[7.5px] tracking-[0.24em] sm:text-[8.5px]';

  const flagW = isList ? 10 : isCompact ? 12 : isCardGrid ? 14 : isModalMobile ? 12 : isModalTablet ? 15 : isModalPc ? 13 : 16;
  const flagH = isList ? 7 : isCompact ? 8 : isCardGrid ? 10 : isModalMobile ? 8 : isModalTablet ? 10 : isModalPc ? 9 : 11;

  const plateText = isList
    ? 'text-[16px] tracking-[0.06em]'
    : isCompact
      ? 'text-[22px] tracking-[0.08em]'
      : isCardGrid
        ? 'text-[26px] tracking-[0.1em] sm:text-[28px]'
        : isModalMobile
          ? 'text-[20px] tracking-[0.1em]'
          : isModalTablet
            ? 'text-[26px] tracking-[0.12em]'
            : isModalPc
              ? 'text-[26px] tracking-[0.12em] xl:text-[28px]'
              : isModal
                ? 'text-[30px] tracking-[0.12em] sm:text-[34px]'
                : 'text-[30px] tracking-[0.12em] sm:text-[34px]';

  const mockup = (
    <div
      className={`${w} aspect-[400/140] relative grid grid-rows-[22%_78%] overflow-hidden rounded-[3px] border-[1.75px] border-[#1a1a1a] bg-white shadow-[0_2px_5px_-1px_rgba(0,0,0,0.3),0_1px_2px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] ${selectable ? 'select-text' : 'select-none'}`}
      aria-hidden
    >
      <div className="pointer-events-none absolute inset-[1.25px] z-10 rounded-[2px] border border-black/20" />

      <div
        className={`relative z-[1] flex min-h-0 items-center justify-between ${
          isGarantiaBand ? 'bg-[#C8102E]' : 'bg-[#003399]'
        } ${isList || isCompact || isModalMobile ? 'px-1.5' : 'px-2 sm:px-2.5'}`}
      >
        <span
          className={`font-semibold uppercase leading-none text-white ${bandText} ${
            isGarantiaBand && isList ? '!tracking-[0.08em]' : ''
          }`}
        >
          {isGarantiaBand ? 'GARANTIA' : 'BRASIL'}
        </span>
        {isGarantiaBand ? (
          <span className="shrink-0 rounded-[1px] px-0.5 text-[5px] font-black uppercase tracking-wide text-white/95">
            OS
          </span>
        ) : (
          <BrazilFlagIcon width={flagW} height={flagH} className="shrink-0 rounded-[1px]" />
        )}
      </div>

      <div
        className={`relative z-[1] flex min-h-0 items-center justify-center overflow-hidden bg-gradient-to-b from-[#fafafa] via-white to-[#ececec] ${
          isCompact || isModalMobile ? 'px-0' : 'px-0.5'
        }`}
      >
        <span
          className={`font-plate max-w-[100%] scale-x-[0.96] text-center font-extrabold uppercase leading-none text-[#0a0a0a] antialiased ${plateText} ${
            blurPlates ? 'blur-plate' : ''
          }`}
        >
          {display.toUpperCase()}
        </span>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="inline-block origin-center" aria-hidden>
        {mockup}
      </div>
    );
  }

  return (
    <div className="inline-block origin-right" aria-hidden>
      {mockup}
    </div>
  );
}
