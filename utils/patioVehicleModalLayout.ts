import { iosModalClose, iosVehicleModalInsetCard, iosVehicleModalInput } from '../components/ui/iosModalStyles';

export type PatioVehicleModalCompact = {
  grid: string;
  row: string;
  splitRow: string;
  deliveryDateStack: string;
  deliveryDateControlRow: string;
  deliveryDateBar: string;
  deliveryDateBarLabel: string;
  dateInputBar: string;
  iconSquircle: string;
  iconGlyph: string;
  titleText: string;
  bodyText: string;
  assignHint: string;
  chevron: string;
  numericInput: string;
  dateInput: string;
  dateFieldWrap: string;
  dateFieldLabel: string;
  dateFieldRow: string;
  saveBtn: string;
  saveIcon: string;
  salvo: string;
  mechanicWrap: string;
  mechanicWrench: string;
  emptyTech: string;
  fieldRow: string;
};

export type PatioVehicleModalMode = 'mobile' | 'tabletPortrait' | 'desktop';

export type PatioVehicleModalLayout = {
  mode: PatioVehicleModalMode;
  overlay: string;
  shell: string;
  scroll: string;
  header: string;
  headerInner: string;
  headerMeta: string;
  headerTitlePad: string;
  title: string;
  titlePlateRow: string;
  stagePill: string;
  brandLogoSize: 'modal' | 'modalTablet' | 'modalPc';
  plateMockupSize: 'modal' | 'modalTablet' | 'modalMobile' | 'modalPc';
  body: string;
  mainCol: string;
  asideCol: string;
  insetCard: string;
  input: string;
  closeBtn: string;
  assignHintLabel: string;
  openHintLabel: string;
  sectionTitle: string;
  commentsList: string;
  customerMetaLabel: string;
  technicianMetaLabel: string;
  deliveryDateMetaLabel: string;
  hideOsBadge: boolean;
  showStageRing: boolean;
  isMetaPcLike: boolean;
  compact: PatioVehicleModalCompact;
};

const COMPACT_MOBILE: PatioVehicleModalCompact = {
  grid: 'gap-2 sm:gap-2.5',
  row: 'relative flex items-center gap-2 px-2.5 py-2 sm:gap-2.5 sm:px-3 sm:py-2.5',
  splitRow:
    'relative flex flex-col gap-[clamp(0.35rem,1.8vw,0.7rem)] px-2.5 py-2 sm:flex-row sm:items-center sm:gap-[clamp(0.5rem,1.2vw,1rem)] sm:px-3 sm:py-2.5',
  iconSquircle:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200/95 bg-gradient-to-b from-white to-zinc-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-4px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:from-white/[0.12] dark:to-white/[0.04]',
  iconGlyph: 'h-4 w-4 text-[#007AFF] dark:text-[#7ab8ff]',
  titleText:
    'text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400 sm:text-[12px]',
  bodyText:
    'mt-0.5 truncate text-[12px] font-semibold leading-tight text-zinc-900 dark:text-white portrait:text-[9.4px]',
  assignHint: 'mt-0.5 text-[12px] font-semibold leading-tight text-[#007AFF] dark:text-[#7ab8ff]',
  chevron: 'relative z-[1] h-3.5 w-3.5 shrink-0',
  numericInput:
    'min-w-0 flex-1 rounded-lg border border-zinc-300/90 bg-zinc-50 px-2.5 py-1.5 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] placeholder:text-zinc-400 focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.12] dark:bg-zinc-950/50 dark:text-white dark:placeholder:text-zinc-500 sm:max-w-[180px] sm:flex-none',
  dateInput:
    'min-w-0 flex-1 rounded-lg border border-zinc-300/90 bg-zinc-50 px-2.5 py-1.5 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.1] dark:bg-zinc-950/50 dark:text-white sm:min-w-[11rem] sm:max-w-[min(100%,16rem)]',
  saveBtn:
    'inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-md transition-all disabled:opacity-50',
  saveIcon: 'h-3.5 w-3.5',
  salvo: 'text-[11px] font-semibold text-green-600 dark:text-green-400',
  mechanicWrap:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-md portrait:scale-[0.78] portrait:origin-center',
  mechanicWrench:
    'h-4 w-4 text-white opacity-95 [filter:drop-shadow(0_1px_1px_rgba(0,0,0,0.35))] portrait:scale-[0.78]',
  emptyTech:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#007AFF]/35 bg-[#007AFF]/[0.08] dark:border-[#007AFF]/45 dark:bg-[#007AFF]/12',
  fieldRow: 'flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:ml-auto sm:justify-end',
  deliveryDateStack: '',
  deliveryDateControlRow: '',
  deliveryDateBar: '',
  deliveryDateBarLabel: '',
  dateInputBar: '',
  dateFieldWrap: '',
  dateFieldLabel: '',
  dateFieldRow: '',
};

/** PC: faixa meta simétrica — mesma altura, inputs compactos (Fase 1: ritmo/espaçamento). */
const COMPACT_DESKTOP: PatioVehicleModalCompact = {
  grid: 'gap-2.5',
  row: 'patio-vm-meta-inner relative flex min-h-[3.5rem] items-center gap-2.5 px-3 py-2.5',
  splitRow:
    'patio-vm-meta-inner relative flex min-h-[3.5rem] w-full min-w-0 flex-row flex-nowrap items-center gap-2 px-3 py-2.5',
  deliveryDateStack: '',
  deliveryDateControlRow: '',
  deliveryDateBar: '',
  deliveryDateBarLabel: '',
  dateInputBar: '',
  iconSquircle:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200/95 bg-gradient-to-b from-white to-zinc-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-4px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:from-white/[0.12] dark:to-white/[0.04]',
  iconGlyph: 'h-3.5 w-3.5 text-[#007AFF] dark:text-[#7ab8ff]',
  titleText:
    'whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400',
  bodyText: 'mt-0.5 truncate text-[12px] font-semibold leading-tight text-zinc-900 dark:text-white',
  assignHint: 'mt-0.5 truncate text-[12px] font-semibold leading-tight text-[#007AFF] dark:text-[#7ab8ff]',
  chevron: 'relative z-[1] h-3.5 w-3.5 shrink-0',
  numericInput:
    'patio-vm-meta-input patio-vm-meta-input--km h-8 w-[4.75rem] min-w-0 shrink-0 rounded-md border border-zinc-300/90 bg-zinc-50 px-2 py-1 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] placeholder:text-zinc-400 focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.12] dark:bg-zinc-950/50 dark:text-white dark:placeholder:text-zinc-500',
  dateInput:
    'patio-vm-meta-input patio-vm-meta-input--date h-8 w-[8.25rem] min-w-0 shrink-0 rounded-md border border-zinc-300/90 bg-zinc-50 px-2 py-1 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.1] dark:bg-zinc-950/50 dark:text-white',
  dateFieldWrap: '',
  dateFieldLabel: '',
  dateFieldRow: '',
  saveBtn:
    'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-white shadow-md transition-all hover:brightness-105 disabled:opacity-50',
  saveIcon: 'h-3.5 w-3.5',
  salvo: 'sr-only',
  mechanicWrap:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md shadow-md',
  mechanicWrench:
    'h-3.5 w-3.5 text-white opacity-95 [filter:drop-shadow(0_1px_1px_rgba(0,0,0,0.35))]',
  emptyTech:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-dashed border-[#007AFF]/35 bg-[#007AFF]/[0.08] dark:border-[#007AFF]/45 dark:bg-[#007AFF]/12',
  fieldRow: 'ml-auto flex shrink-0 items-center gap-1',
};

/** Tablet vertical (~653×1045): meta compacta em 2×3, tipografia calibrada. */
const COMPACT_TABLET_PORTRAIT: PatioVehicleModalCompact = {
  grid: 'gap-2',
  row: 'patio-vm-meta-inner relative flex min-h-[3rem] items-center gap-2 px-2.5 py-2',
  splitRow:
    'patio-vm-meta-inner relative flex min-h-[3rem] w-full min-w-0 flex-row flex-nowrap items-center gap-1.5 px-2.5 py-2',
  deliveryDateStack: '',
  deliveryDateControlRow: '',
  deliveryDateBar: '',
  deliveryDateBarLabel: '',
  dateInputBar: '',
  iconSquircle:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200/95 bg-gradient-to-b from-white to-zinc-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-4px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:from-white/[0.12] dark:to-white/[0.04]',
  iconGlyph: 'h-3.5 w-3.5 text-[#007AFF] dark:text-[#7ab8ff]',
  titleText:
    'truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400',
  bodyText:
    'mt-0.5 truncate text-[13px] font-semibold leading-tight text-zinc-900 dark:text-white',
  assignHint:
    'mt-0.5 truncate text-[12.5px] font-semibold leading-tight text-[#007AFF] dark:text-[#7ab8ff]',
  chevron: 'relative z-[1] h-3.5 w-3.5 shrink-0',
  numericInput:
    'patio-vm-meta-input patio-vm-meta-input--km h-8 w-[4.5rem] min-w-0 shrink-0 rounded-md border border-zinc-300/90 bg-zinc-50 px-2 py-1 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] placeholder:text-zinc-400 focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.12] dark:bg-zinc-950/50 dark:text-white dark:placeholder:text-zinc-500',
  dateInput:
    'patio-vm-meta-input patio-vm-meta-input--date h-8 w-[7.75rem] min-w-0 shrink-0 rounded-md border border-zinc-300/90 bg-zinc-50 px-2 py-1 text-[13px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.1] dark:bg-zinc-950/50 dark:text-white',
  dateFieldWrap: '',
  dateFieldLabel: '',
  dateFieldRow: '',
  saveBtn:
    'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-white shadow-md transition-all hover:brightness-105 disabled:opacity-50',
  saveIcon: 'h-3.5 w-3.5',
  salvo: 'sr-only',
  mechanicWrap: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-md shadow-md',
  mechanicWrench:
    'h-3.5 w-3.5 text-white opacity-95 [filter:drop-shadow(0_1px_1px_rgba(0,0,0,0.35))]',
  emptyTech:
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-dashed border-[#007AFF]/35 bg-[#007AFF]/[0.08] dark:border-[#007AFF]/45 dark:bg-[#007AFF]/12',
  fieldRow: 'ml-auto flex shrink-0 items-center gap-1',
};

/** Celular: base do tablet com data de entrega bem estreita (libera o ícone). */
const COMPACT_MOBILE_TABLET_LIKE: PatioVehicleModalCompact = {
  ...COMPACT_TABLET_PORTRAIT,
  splitRow:
    'patio-vm-meta-inner relative flex min-h-[3rem] w-full min-w-0 flex-row flex-nowrap items-center gap-0.5 px-1.5 py-2',
  dateInput:
    'patio-vm-meta-input patio-vm-meta-input--date h-8 w-[3.85rem] min-w-0 max-w-[3.85rem] shrink-0 rounded-md border border-zinc-300/90 bg-zinc-50 px-0.5 py-1 text-[10px] tabular-nums text-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] focus:border-[#007AFF]/50 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 dark:border-white/[0.1] dark:bg-zinc-950/50 dark:text-white',
  fieldRow: 'ml-auto flex min-w-0 shrink items-center gap-0.5',
  iconSquircle:
    'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-200/95 bg-gradient-to-b from-white to-zinc-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-4px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:from-white/[0.12] dark:to-white/[0.04]',
  iconGlyph: 'h-3 w-3 text-[#007AFF] dark:text-[#7ab8ff]',
  saveBtn:
    'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-white shadow-md transition-all hover:brightness-105 disabled:opacity-50',
  saveIcon: 'h-3 w-3',
};

const STAGE_PILL_BASE =
  'inline-flex items-center gap-1.5 border-0 font-black uppercase shadow-none transition-[filter,transform] hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/45 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0a0a0a]';

export function getPatioVehicleModalLayout(
  isPc: boolean,
  isTabletPortrait = false
): PatioVehicleModalLayout {
  if (!isPc && isTabletPortrait) {
    return {
      mode: 'tabletPortrait',
      overlay:
        'fixed inset-x-0 bottom-0 top-[var(--touch-module-topbar-offset,calc(2.75rem+env(safe-area-inset-top,0px)))] z-[100] flex flex-col overscroll-none touch-pan-y bg-[#F2F2F7] dark:bg-[#0b0d12] animate-in fade-in duration-200 p-0',
      shell:
        'relative flex h-full max-h-full w-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-[#F2F2F7] pb-[env(safe-area-inset-bottom)] shadow-none dark:bg-[#0b0d12]',
      scroll:
        'patio-vm-scroll patio-vm-scroll--minimal min-h-0 flex-1 overflow-y-auto overscroll-none',
      // Hero sticky fica fora do scroll; aqui só meta + corpo.
      header: 'px-3.5 pb-2 pt-3 sm:px-5',
      headerInner: 'mb-0 flex flex-col gap-2.5',
      headerTitlePad: '',
      headerMeta:
        'patio-vm-header-meta patio-vm-header-meta--tablet mt-0 grid w-full min-w-0 grid-cols-2 gap-2',
      title:
        'font-display min-w-0 truncate text-[1.55rem] font-semibold leading-none tracking-[-0.03em] text-slate-900 sm:text-[1.75rem] dark:text-white',
      titlePlateRow: 'mt-0.5 flex min-w-0 items-center gap-2.5',
      stagePill: `${STAGE_PILL_BASE} rounded-[16px] px-3.5 py-2.5 text-[13px] tracking-[0.12em]`,
      brandLogoSize: 'modalTablet',
      plateMockupSize: 'modalTablet',
      body: 'grid grid-cols-1 gap-3.5 px-3.5 pb-5 pt-3 sm:gap-4 sm:px-5',
      mainCol: 'min-w-0 space-y-3.5 sm:space-y-4',
      asideCol: 'min-w-0 space-y-4',
      insetCard: iosVehicleModalInsetCard,
      input: iosVehicleModalInput,
      closeBtn:
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 dark:bg-white/[0.08] dark:text-white/90 dark:hover:bg-white/[0.14]',
      assignHintLabel: 'Toque para atribuir',
      openHintLabel: 'Toque para abrir',
      sectionTitle: '',
      commentsList:
        'patio-vm-scroll--minimal space-y-2.5 bg-[#F2F2F7]/80 p-3 dark:bg-black/25',
      customerMetaLabel: 'Cliente',
      technicianMetaLabel: 'Técnico responsável',
      deliveryDateMetaLabel: 'Entrega',
      hideOsBadge: true,
      showStageRing: false,
      isMetaPcLike: true,
      compact: COMPACT_TABLET_PORTRAIT,
    };
  }

  if (!isPc) {
    // Celular: mesmo hero da referência; placa um pouco menor.
    // Fica abaixo da ModuleTopbar colorida (faixa do módulo).
    return {
      mode: 'mobile',
      overlay:
        'fixed inset-x-0 bottom-0 top-[var(--touch-module-topbar-offset,calc(2.75rem+env(safe-area-inset-top,0px)))] z-[100] flex flex-col overscroll-none touch-pan-y bg-[#F2F2F7] dark:bg-[#0b0d12] animate-in fade-in duration-200 p-0',
      shell:
        'relative flex h-full max-h-full w-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-[#F2F2F7] pb-[env(safe-area-inset-bottom)] shadow-none dark:bg-[#0b0d12]',
      scroll:
        'patio-vm-scroll patio-vm-scroll--minimal min-h-0 flex-1 overflow-y-auto overscroll-none',
      header: 'px-3.5 pb-2 pt-3 sm:px-4',
      headerInner: 'mb-0 flex flex-col gap-2.5',
      headerTitlePad: '',
      headerMeta:
        'patio-vm-header-meta patio-vm-header-meta--tablet mt-0 grid w-full min-w-0 grid-cols-2 gap-2',
      title:
        'font-display min-w-0 truncate text-[1.45rem] font-semibold leading-none tracking-[-0.03em] text-slate-900 sm:text-[1.6rem] dark:text-white',
      titlePlateRow: 'mt-0.5 flex min-w-0 items-center gap-2.5',
      stagePill: `${STAGE_PILL_BASE} rounded-[16px] px-3.5 py-2.5 text-[13px] tracking-[0.12em]`,
      brandLogoSize: 'modalTablet',
      plateMockupSize: 'modalMobile',
      body: 'grid grid-cols-1 gap-3.5 px-3.5 pb-5 pt-3 sm:px-4',
      mainCol: 'min-w-0 space-y-3.5',
      asideCol: 'min-w-0 space-y-4',
      insetCard: iosVehicleModalInsetCard,
      input: iosVehicleModalInput,
      closeBtn:
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 dark:bg-white/[0.08] dark:text-white/90 dark:hover:bg-white/[0.14]',
      assignHintLabel: 'Toque para atribuir',
      openHintLabel: 'Toque para abrir',
      sectionTitle: '',
      commentsList:
        'patio-vm-scroll--minimal space-y-2.5 bg-[#F2F2F7]/80 p-3 dark:bg-black/25',
      customerMetaLabel: 'Cliente',
      technicianMetaLabel: 'Técnico responsável',
      deliveryDateMetaLabel: 'Entrega',
      hideOsBadge: true,
      showStageRing: false,
      isMetaPcLike: true,
      compact: COMPACT_MOBILE_TABLET_LIKE,
    };
  }

  return {
    mode: 'desktop',
    overlay:
      'patio-vehicle-modal patio-vehicle-modal--desktop patio-vm-shell-v1 rda-native-os-surface fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[var(--rda-canvas)] animate-in fade-in duration-200',
    shell:
      'patio-vehicle-modal__shell relative flex h-[100dvh] max-h-[100dvh] w-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-[var(--rda-canvas)] shadow-none',
    // Grid 2 colunas / 1 row: .patio-vm-desktop-left (chrome+miolo) | aside.
    // Aside NÃO compartilha rows com o chrome — evita inflar vão sob as abas.
    scroll:
      'patio-vm-scroll patio-vm-desktop-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-auto custom-scrollbar',
    // RDA Native: chrome compacto, superfície sem borda decorativa.
    header:
      'patio-vm-desktop-header shrink-0 border-b border-[color:var(--rda-separator)] bg-[var(--rda-surface)] px-6 py-3.5 xl:px-8',
    headerInner: 'flex w-full min-w-0 flex-col gap-2.5',
    headerTitlePad: 'min-w-0 pb-0.5',
    headerMeta:
      'patio-vm-header-meta patio-vm-header-meta--pc mt-3.5 grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4',
    title:
      'patio-vehicle-modal__title font-vehicle min-w-0 flex-1 truncate text-[1.75rem] font-semibold uppercase leading-[1.05] tracking-[-0.02em] text-[color:var(--rda-text)] xl:text-[1.875rem]',
    titlePlateRow: 'mt-0 flex min-w-0 items-center gap-3.5',
    stagePill: `${STAGE_PILL_BASE} rounded-[16px] px-4 py-2 text-[15px] tracking-widest`,
    brandLogoSize: 'modalPc',
    plateMockupSize: 'modalPc',
    body: 'patio-vm-desktop-body',
    // flex+gap (não space-y): a sentinela absoluta do chrome não vira “irmão”.
    // padding-top real vem do token CSS --patio-vm-tab-panel-gap (0.75rem).
    mainCol: 'patio-vm-main-col relative flex min-w-0 flex-col gap-5 px-6 pb-8 pt-0 xl:px-8',
    asideCol:
      'patio-vm-aside-col patio-vm-aside-v2 custom-scrollbar min-w-0 space-y-4 border-[color:var(--rda-separator)] bg-[var(--rda-canvas)] px-5 py-5 xl:px-6 xl:py-6',
    insetCard:
      'patio-vm-card overflow-hidden rounded-[var(--rda-radius-card)] border-0 bg-[var(--rda-surface)] shadow-none',
    input:
      'rda-native-os-input w-full rounded-[var(--rda-radius-field)] border-0 bg-[var(--rda-input)] px-3 text-[13px] leading-relaxed text-[color:var(--rda-text)] placeholder:text-[color:var(--rda-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[color:var(--rda-focus-ring)] transition-shadow',
    closeBtn:
      'patio-vehicle-modal__icon-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--rda-input)] text-[color:var(--rda-text)] transition-colors hover:opacity-90',
    assignHintLabel: 'Clique para atribuir',
    openHintLabel: 'Clique para abrir',
    sectionTitle:
      'mb-2.5 flex items-center gap-1.5 text-[14px] font-semibold tracking-tight text-[color:var(--rda-text-secondary)]',
    commentsList:
      'custom-scrollbar space-y-2.5 rounded-[var(--rda-radius-group)] bg-[var(--rda-group)] p-3',
    customerMetaLabel: 'Cliente',
    technicianMetaLabel: 'Técnico',
    deliveryDateMetaLabel: 'Entrada',
    hideOsBadge: true,
    showStageRing: true,
    isMetaPcLike: true,
    compact: COMPACT_DESKTOP,
  };
}

export function getPatioHistoryModalLayout(isPc: boolean): {
  overlay: string;
  shell: string;
  closeBtn: string;
} {
  if (!isPc) {
    // Tablet/mobile: tela cheia abaixo da ModuleTopbar (faixa do módulo).
    return {
      overlay:
        'fixed inset-x-0 bottom-0 top-[var(--touch-module-topbar-offset,calc(2.75rem+env(safe-area-inset-top,0px)))] z-[100] flex flex-col overscroll-none touch-pan-y bg-[#F2F2F7] dark:bg-[#0b0d12] animate-in fade-in duration-200 p-0',
      shell:
        'relative flex h-full max-h-full w-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-[#F2F2F7] pb-[env(safe-area-inset-bottom)] shadow-none dark:bg-[#0b0d12]',
      closeBtn: iosModalClose,
    };
  }
  return {
    overlay:
      'patio-vehicle-modal patio-vehicle-modal--desktop fixed inset-0 z-[100] flex flex-col overflow-hidden overscroll-none bg-[#E8E8ED] dark:bg-[#0a0a0a] animate-in fade-in duration-200',
    shell:
      'patio-vehicle-modal__shell relative flex h-[100dvh] max-h-[100dvh] w-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-[#E8E8ED] dark:bg-[#0a0a0a]',
    closeBtn:
      'patio-vehicle-modal__icon-btn absolute top-6 right-6 z-20 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-zinc-300/80 bg-white text-zinc-600 shadow-sm transition-colors hover:bg-zinc-100 dark:border-white/[0.12] dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700',
  };
}
