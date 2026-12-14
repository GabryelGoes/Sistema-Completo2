import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, Expand, PackageMinus, PackagePlus, Pencil, ShoppingCart, X } from 'lucide-react';
import {
  getWorkshopPartPurchases,
  lookupWorkshopAbsModuleByCode,
  lookupWorkshopPartByCode,
  type WorkshopPart,
} from '../services/apiService';
import {
  looksLikeAbsModuleCode,
  normalizeAbsModuleCode,
} from '../utils/workshopAbsModules';
import { storageSiteLabel } from '../utils/workshopPartFields';
import {
  formatWorkshopPartQty,
  getWorkshopPartStockStatus,
} from '../utils/workshopPartStock';
import { purchasePipelineBannerText } from '../utils/workshopPartStockMovementNotes';
import { BarcodeScanField } from './BarcodeScanField';
import { PartPhotoImg } from './ui/PartPhotoImg';
import { RegistrationPortal } from './ui/RegistrationPortal';
import { resolveIosModalOverlayClass, NESTED_STOCK_OVERLAY_Z } from './ui/iosModalStyles';
import { useDesktopShellLayout } from './ui/DesktopShellContext';
import { useBrowserBackLayer } from './ui/BackNavigationContext';
import {
  estoquePcFlowClass,
  useEstoquePcLayout,
} from './estoque/EstoquePcLayoutContext';

import { DynamicPill } from './ui/DynamicPill';
export type WorkshopPartScanHubModalProps = {
  isOpen: boolean;
  onClose: () => void;
  catalogParts?: WorkshopPart[];
  /** Código vindo da pistola USB / leitura externa — troca o produto exibido. */
  externalScanCode?: string | null;
  /** Token crescente para permitir reler o mesmo código. */
  externalScanToken?: number | null;
  /** Confirma que o código externo foi consumido (evita reprocessar). */
  onExternalScanConsumed?: () => void;
  onEditProduct: (part: WorkshopPart) => void;
  onStockEntry: (part: WorkshopPart) => void;
  onRegisterProduct: (barcode: string) => void;
  onSaleOutbound: (part: WorkshopPart) => void;
  onConsumableOutbound: (part: WorkshopPart) => void;
  /** Abre a ficha completa do produto (botão Expandir no card de leitura). */
  onViewProduct?: (part: WorkshopPart) => void;
  /** Quando o código é um módulo ABS (ABS-######), abre a área ABS. */
  onOpenAbsModule?: (publicId: string) => void;
  /** Classe Tailwind de z-index do overlay (padrão: nested stock). */
  overlayZClass?: string;
};

type ResolvedState =
  | { kind: 'idle' }
  | { kind: 'part'; code: string; part: WorkshopPart }
  | { kind: 'missing_part'; code: string };

function fmtMoney(n: number | null | undefined): string {
  return `R$ ${Number(n ?? 0).toFixed(2)}`;
}

export function WorkshopPartScanHubModal({
  isOpen,
  onClose,
  catalogParts = [],
  externalScanCode = null,
  externalScanToken = null,
  onExternalScanConsumed,
  onEditProduct,
  onStockEntry,
  onRegisterProduct,
  onSaleOutbound,
  onConsumableOutbound,
  onViewProduct,
  onOpenAbsModule,
  overlayZClass = NESTED_STOCK_OVERLAY_Z,
}: WorkshopPartScanHubModalProps) {
  const isDesktopShell = useDesktopShellLayout();
  const pcLayout = useEstoquePcLayout();
  const [code, setCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedState>({ kind: 'idle' });
  const [purchaseBanner, setPurchaseBanner] = useState<string | null>(null);
  const lastExternalTokenRef = useRef<number | null>(null);
  const lookupSeqRef = useRef(0);

  useBrowserBackLayer(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) {
      lastExternalTokenRef.current = null;
      return;
    }
    setCode('');
    setError(null);
    setResolved({ kind: 'idle' });
    setLookingUp(false);
    setPurchaseBanner(null);
    // Não zera lastExternalTokenRef aqui: o efeito de externalScan consome na abertura.
    lookupSeqRef.current += 1;
  }, [isOpen]);

  useEffect(() => {
    if (resolved.kind !== 'part') {
      setPurchaseBanner(null);
      return;
    }
    let cancelled = false;
    void getWorkshopPartPurchases(resolved.part.id)
      .then((rows) => {
        if (cancelled) return;
        setPurchaseBanner(purchasePipelineBannerText(rows.map((r) => r.status)));
      })
      .catch(() => {
        if (!cancelled) setPurchaseBanner(null);
      });
    return () => {
      cancelled = true;
    };
  }, [resolved]);

  useEffect(() => {
    if (resolved.kind !== 'part' || catalogParts.length === 0) return;
    const fresh = catalogParts.find((p) => p.id === resolved.part.id);
    if (!fresh) return;
    if (
      fresh.stock_qty === resolved.part.stock_qty &&
      fresh.unit_price === resolved.part.unit_price &&
      fresh.name === resolved.part.name &&
      fresh.photo_url === resolved.part.photo_url
    ) {
      return;
    }
    setResolved({ kind: 'part', code: resolved.code, part: fresh });
  }, [catalogParts, resolved]);

  const handleSubmitCode = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const seq = ++lookupSeqRef.current;
      setLookingUp(true);
      setError(null);
      try {
        {
          const absId = normalizeAbsModuleCode(trimmed);
          if (absId && onOpenAbsModule) {
            const abs = await lookupWorkshopAbsModuleByCode(absId);
            if (seq !== lookupSeqRef.current) return;
            onOpenAbsModule(abs.module?.public_id || abs.public_id || absId);
            return;
          }
          if (looksLikeAbsModuleCode(trimmed) && !absId) {
            if (seq !== lookupSeqRef.current) return;
            setError('ID de módulo ABS inválido. Use o formato ABS-000001.');
            return;
          }
        }
        const found = await lookupWorkshopPartByCode(trimmed);
        if (seq !== lookupSeqRef.current) return;
        if (found) setResolved({ kind: 'part', code: trimmed, part: found });
        else setResolved({ kind: 'missing_part', code: trimmed });
      } catch (e) {
        if (seq !== lookupSeqRef.current) return;
        setError(e instanceof Error ? e.message : 'Falha ao consultar o código.');
      } finally {
        if (seq === lookupSeqRef.current) setLookingUp(false);
      }
    },
    [onOpenAbsModule]
  );

  useEffect(() => {
    if (!isOpen || !externalScanCode || externalScanToken == null) return;
    if (lastExternalTokenRef.current === externalScanToken) return;
    lastExternalTokenRef.current = externalScanToken;
    setCode('');
    void handleSubmitCode(externalScanCode);
    onExternalScanConsumed?.();
  }, [externalScanCode, externalScanToken, handleSubmitCode, isOpen, onExternalScanConsumed]);

  if (!isOpen) return null;

  const overlayClass = resolveIosModalOverlayClass(isDesktopShell, overlayZClass);
  const hasResult = resolved.kind !== 'idle';
  const showingPart = resolved.kind === 'part';

  return (
    <RegistrationPortal>
      <div
        className={estoquePcFlowClass(pcLayout, 'scan', overlayClass)}
        role="dialog"
        aria-modal="true"
        aria-label="Peça identificada"
        onClick={onClose}
      >
        <div
          className={`estoque-pc-flow-shell flex w-full flex-col overflow-hidden rounded-[1.75rem] border-0 bg-zinc-50 shadow-none dark:bg-zinc-950 ${
            isDesktopShell
              ? showingPart
                ? 'max-h-[min(720px,92vh)] max-w-5xl'
                : 'max-h-[min(640px,90vh)] max-w-3xl'
              : 'max-h-[min(920px,94vh)] max-w-lg'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <header
            className={`estoque-pc-flow-header flex shrink-0 items-start justify-between gap-3 border-b border-zinc-200/60 dark:border-white/[0.08] ${
              isDesktopShell ? 'px-6 py-3.5' : 'px-5 py-4'
            }`}
          >
            <div className="min-w-0">
              <p
                className={
                  pcLayout
                    ? 'estoque-pc-flow-eyebrow'
                    : 'text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400'
                }
              >
                {pcLayout ? 'Estoque · Leitura' : 'Estoque'}
              </p>
              <h2
                className={`font-bold text-zinc-900 dark:text-white ${
                  isDesktopShell ? 'text-[20px]' : 'text-[18px]'
                }`}
              >
                {hasResult ? 'Item identificado' : 'Leitura de código'}
              </h2>
              <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                {hasResult
                  ? 'Leia outro código para trocar o item exibido.'
                  : 'Pistola USB, câmera ou digitação.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-700 transition hover:bg-zinc-300 dark:bg-white/10 dark:text-zinc-200"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div
            data-estoque-flow-scroll={pcLayout ? '' : undefined}
            className={`min-h-0 flex-1 ${
              isDesktopShell && showingPart
                ? 'overflow-hidden px-6 py-4'
                : `overflow-y-auto ${isDesktopShell ? 'px-6 py-4' : 'px-5 py-4'}`
            } ${isDesktopShell && showingPart ? 'flex flex-col gap-3' : 'space-y-4'}`}
          >
            <div className={pcLayout ? 'estoque-pc-scan-field' : undefined}>
              <BarcodeScanField
                value={code}
                onChange={setCode}
                onSubmitCode={handleSubmitCode}
                disabled={lookingUp}
                autoFocus
                placeholder="Código de barras ou numérico…"
                className={isDesktopShell ? 'shrink-0' : undefined}
              />
            </div>

            {lookingUp ? (
              <div className="flex items-center justify-center gap-2 py-4 text-[14px] text-zinc-500">
                <DynamicPill decorative />
                Consultando…
              </div>
            ) : null}

            {error ? (
              <p className="rounded-xl border-0 bg-red-50 px-3 py-2.5 text-[13px] text-red-800 shadow-none dark:bg-red-950/40 dark:text-red-200">
                {error}
              </p>
            ) : null}

            {resolved.kind === 'part' ? (
              <PartQuickCard
                part={resolved.part}
                scannedCode={resolved.code}
                desktopLayout={isDesktopShell}
                purchaseBanner={purchaseBanner}
                onExpand={
                  onViewProduct
                    ? () => {
                        onViewProduct(resolved.part);
                      }
                    : undefined
                }
                onEdit={() => {
                  onEditProduct(resolved.part);
                  onClose();
                }}
                onStockEntry={() => {
                  onStockEntry(resolved.part);
                  onClose();
                }}
                onSale={() => {
                  onSaleOutbound(resolved.part);
                  onClose();
                }}
                onConsumable={() => {
                  onConsumableOutbound(resolved.part);
                  onClose();
                }}
              />
            ) : null}

            {resolved.kind === 'missing_part' ? (
              <div className="space-y-3">
                <div className="rounded-2xl border-0 bg-amber-50 p-4 shadow-none dark:bg-amber-950/35">
                  <p className="text-[14px] font-semibold text-amber-950 dark:text-amber-100">
                    Produto não cadastrado
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-amber-900/85 dark:text-amber-200/85">
                    O código{' '}
                    <span className="font-mono font-semibold">{resolved.code}</span> não existe no
                    estoque. Deseja cadastrar este produto agora?
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRegisterProduct(resolved.code);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border-0 bg-emerald-600 px-4 py-3.5 text-left text-white shadow-none transition hover:bg-emerald-500"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <PackagePlus className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">Sim, cadastrar</span>
                    <span className="block text-[12px] text-white/80">Abrir ficha com este código</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex w-full items-center justify-center rounded-2xl border-0 bg-zinc-100 px-4 py-3 text-[14px] font-semibold text-zinc-800 transition hover:bg-zinc-200/90 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/15"
                >
                  Não agora
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </RegistrationPortal>
  );
}

function PartQuickCard({
  part,
  scannedCode,
  desktopLayout = false,
  purchaseBanner = null,
  onExpand,
  onEdit,
  onStockEntry,
  onSale,
  onConsumable,
}: {
  part: WorkshopPart;
  scannedCode: string;
  desktopLayout?: boolean;
  purchaseBanner?: string | null;
  onExpand?: () => void;
  onEdit: () => void;
  onStockEntry: () => void;
  onSale: () => void;
  onConsumable: () => void;
}) {
  const stockStatus = getWorkshopPartStockStatus(part);
  const qty = formatWorkshopPartQty(part.stock_qty);
  const unit = part.unit_of_measure || 'UN';
  const codeLine =
    [part.barcode, part.original_code, part.numeric_code].filter(Boolean).join(' · ') || scannedCode;
  const stockTone =
    stockStatus === 'zero'
      ? 'bg-red-600 text-white'
      : stockStatus === 'low'
        ? 'bg-amber-500 text-amber-950'
        : 'bg-emerald-600 text-white';
  const stockHint =
    stockStatus === 'zero' ? 'Sem saldo' : stockStatus === 'low' ? 'Abaixo do mínimo' : 'Saldo ok';

  const photo = (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-zinc-100 via-zinc-50 to-emerald-50/40 dark:from-zinc-800 dark:via-zinc-900 dark:to-emerald-950/30 ${
        desktopLayout
          ? 'h-[7.5rem] w-[7.5rem] rounded-[1.35rem] ring-1 ring-black/[0.04] dark:ring-white/[0.08]'
          : 'h-20 w-20 rounded-xl'
      }`}
    >
      {part.photo_url ? (
        <>
          <PartPhotoImg
            src={part.photo_url}
            alt=""
            className={`h-full w-full object-cover ${desktopLayout ? 'scale-[1.02]' : ''}`}
          />
          {desktopLayout ? (
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25"
              aria-hidden
            />
          ) : null}
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[11px] font-bold text-zinc-400">
          Sem foto
        </div>
      )}
    </div>
  );

  const meta = (
    <div className="min-w-0 flex-1">
      <div className={`flex items-start gap-2 ${desktopLayout ? 'gap-3' : ''}`}>
        <p
          className={`min-w-0 flex-1 font-bold leading-snug text-zinc-900 dark:text-white ${
            desktopLayout ? 'text-[18px]' : 'text-[16px]'
          }`}
        >
          {part.name}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {onExpand ? (
            <button
              type="button"
              onClick={onExpand}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[12px] font-semibold text-white transition hover:bg-emerald-500"
              title="Abrir ficha completa do produto"
            >
              <Expand className="h-3.5 w-3.5" strokeWidth={2.2} />
              Expandir
            </button>
          ) : null}
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[12px] font-medium text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            title="Editar cadastro"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
            Editar
          </button>
        </div>
      </div>
      <p className="mt-1 truncate text-[13px] text-zinc-500 dark:text-zinc-400">
        {[part.brand, part.model].filter(Boolean).join(' · ') || '—'}
      </p>
      <p className="mt-1 truncate font-mono text-[12px] text-zinc-600 dark:text-zinc-300">{codeLine}</p>
    </div>
  );

  const stockBanner = (
    <div className={`rounded-2xl px-4 py-3.5 ${stockTone} ${desktopLayout ? 'py-4' : ''}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-90">Quantidade em estoque</p>
      <p
        className={`mt-1 font-bold tabular-nums leading-none tracking-tight ${
          desktopLayout ? 'text-[2.35rem]' : 'text-[2rem]'
        }`}
      >
        {qty}
        <span className="ml-2 text-[1rem] font-semibold opacity-90">{unit}</span>
      </p>
      <p className="mt-2 text-[12px] font-semibold opacity-90">{stockHint}</p>
    </div>
  );

  const purchaseNotice = purchaseBanner ? (
    <div className="flex items-start gap-2.5 rounded-2xl border-0 bg-amber-50 px-3.5 py-3 text-amber-950 shadow-none dark:bg-amber-950/40 dark:text-amber-100">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-200">
        <ClipboardList className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-800/80 dark:text-amber-200/80">
          Aquisição em andamento
        </p>
        <p className="mt-0.5 text-[13px] font-medium leading-snug">{purchaseBanner}</p>
      </div>
    </div>
  ) : null;

  const details = (
    <div className={`grid grid-cols-2 gap-x-4 gap-y-2.5 ${desktopLayout ? 'gap-y-3' : ''}`}>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Local</p>
        <p className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
          {[storageSiteLabel(part.storage_site), part.location].filter(Boolean).join(' · ') || '—'}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Preço unitário</p>
        <p className="text-[13px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
          {fmtMoney(part.unit_price)}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">Mínimo</p>
        <p className="text-[13px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
          {formatWorkshopPartQty(part.min_stock_qty)} {unit}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400">NCM / origem fiscal</p>
        <p className="truncate text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
          {[part.ncm_code, part.fiscal_origin].filter(Boolean).join(' · ') || '—'}
        </p>
      </div>
    </div>
  );

  const actions = (
    <div className={`space-y-2 ${desktopLayout ? 'flex h-full flex-col justify-center space-y-2.5' : ''}`}>
      {onExpand ? (
        <ActionButton
          tone="zinc"
          compact={desktopLayout}
          icon={<Expand className="h-5 w-5" />}
          title="Expandir"
          subtitle="Abrir a ficha completa do produto"
          onClick={onExpand}
        />
      ) : null}
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
        Movimentações
      </p>
      <ActionButton
        tone="sky"
        compact={desktopLayout}
        icon={<PackageMinus className="h-5 w-5" />}
        title="Registrar consumo"
        subtitle="Saída operacional / uso interno na oficina"
        onClick={onConsumable}
      />
      <ActionButton
        tone="emerald"
        compact={desktopLayout}
        icon={<PackagePlus className="h-5 w-5" />}
        title="Registrar recebimento"
        subtitle="Entrada, compra ou reposição de saldo"
        onClick={onStockEntry}
      />
      <ActionButton
        tone="violet"
        compact={desktopLayout}
        icon={<ShoppingCart className="h-5 w-5" />}
        title="Registrar venda"
        subtitle="Saída comercial avulsa ao cliente"
        onClick={onSale}
      />
    </div>
  );

  if (desktopLayout) {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.9fr)] gap-4 overflow-hidden">
        <div className="flex min-h-0 flex-col gap-3 overflow-hidden rounded-2xl border-0 bg-white p-4 shadow-none dark:bg-white/5">
          <div className="flex items-start gap-4">
            {photo}
            {meta}
          </div>
          {stockBanner}
          {purchaseNotice}
          <div className="border-t border-zinc-100 pt-3 dark:border-white/[0.06]">{details}</div>
        </div>
        <div className="min-h-0 overflow-hidden rounded-2xl border-0 bg-white p-4 shadow-none dark:bg-white/5">
          {actions}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border-0 bg-white shadow-none dark:bg-white/5">
        <div className="flex gap-3 p-4">
          {photo}
          {meta}
        </div>
        <div className="mx-4 mb-4 space-y-3">
          {stockBanner}
          {purchaseNotice}
        </div>
        <div className="border-t border-zinc-100 px-4 py-3 dark:border-white/[0.06]">{details}</div>
      </div>
      {actions}
    </div>
  );
}

function ActionButton({
  tone,
  icon,
  title,
  subtitle,
  onClick,
  compact = false,
}: {
  tone: 'emerald' | 'violet' | 'sky' | 'zinc';
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  compact?: boolean;
}) {
  const tones = {
    emerald: {
      row: 'bg-emerald-50 hover:bg-emerald-100/90 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50',
      icon: 'bg-emerald-600 text-white',
      title: 'text-emerald-950 dark:text-emerald-100',
      sub: 'text-emerald-800/80 dark:text-emerald-200/75',
    },
    violet: {
      row: 'bg-violet-50 hover:bg-violet-100/90 dark:bg-violet-950/40 dark:hover:bg-violet-900/50',
      icon: 'bg-violet-600 text-white',
      title: 'text-violet-950 dark:text-violet-100',
      sub: 'text-violet-800/80 dark:text-violet-200/75',
    },
    sky: {
      row: 'bg-sky-50 hover:bg-sky-100/90 dark:bg-sky-950/40 dark:hover:bg-sky-900/50',
      icon: 'bg-sky-600 text-white',
      title: 'text-sky-950 dark:text-sky-100',
      sub: 'text-sky-800/80 dark:text-sky-200/75',
    },
    zinc: {
      row: 'bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100',
      icon: 'bg-white/15 text-white dark:bg-zinc-900 dark:text-white',
      title: 'text-white dark:text-zinc-900',
      sub: 'text-white/75 dark:text-zinc-600',
    },
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border-0 text-left shadow-none transition ${tones.row} ${
        compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
      }`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones.icon}`}>{icon}</span>
      <span className="min-w-0">
        <span className={`block text-[15px] font-semibold ${tones.title}`}>{title}</span>
        <span className={`block text-[12px] ${tones.sub}`}>{subtitle}</span>
      </span>
    </button>
  );
}
