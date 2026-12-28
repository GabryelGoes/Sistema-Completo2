/**
 * Classes de layout do cadastro, compartilhadas entre a página (`ReceptionView`) e o
 * esqueleto de carregamento (`ReceptionSkeleton`) para os dois não divergirem.
 */

export const RECEPTION_MODE_KEY = 'app_reception_mode';

/** Cartão principal da recepção — chapado, sem aro. */
export const receptionPageGlass =
  'relative w-full min-w-0 max-w-full rounded-[2rem] sm:rounded-[2.25rem] border-0 bg-white/70 dark:bg-zinc-900/40 backdrop-blur-2xl shadow-none';

export const receptionSectionShell =
  'min-w-0 max-w-full overflow-x-clip rounded-[24px] border-0 bg-white shadow-none dark:bg-zinc-900/40 dark:backdrop-blur-2xl';

/** Grade de campos da ficha: gap de linha 20px, colunas 16px. */
export const receptionFormCols =
  'grid min-w-0 max-w-full grid-cols-1 gap-x-4 gap-y-5 lg:grid-cols-2';
export const receptionFormCol = 'flex min-w-0 flex-col gap-5';
export const receptionFormRow2 =
  'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start';
export const receptionFormRow3 =
  'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3 sm:items-start';
export const receptionSectionHeader =
  'flex h-10 min-w-0 items-end justify-between gap-2 border-b border-zinc-200/80 pb-2 dark:border-white/[0.08]';
export const receptionSectionTitle =
  'min-w-0 flex-1 truncate text-[14px] font-bold uppercase leading-none tracking-[0.08em] text-zinc-700 dark:text-zinc-200';
/** Botão de ação alinhado ao input (48px). */
export const receptionInlineActionBtn =
  'inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-3 text-sm font-semibold text-zinc-800 transition-all hover:border-[#007AFF]/45 hover:bg-white active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 dark:border-brand-border dark:bg-brand-surfaceHighlight dark:text-zinc-100 dark:hover:border-[#64B5FF]/40';
export const receptionInlineActionBtnLight =
  'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 text-[13px] font-semibold text-zinc-800 shadow-sm transition-all hover:border-[#007AFF]/45 active:scale-[0.98] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-zinc-100 dark:shadow-none';
/** Reserva a altura da dica sob CPF/CNPJ para manter a grade entre colunas. */
export const receptionFieldHintSlot =
  'mt-1 min-h-4 px-1 text-[11px] font-medium leading-4';
