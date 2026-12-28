import React from 'react';
import { useTabletPhonePortraitFullscreen } from '../../hooks/useTabletPhonePortraitFullscreen';
import { useDesktopShellLayout } from '../ui/DesktopShellContext';
import { useDeviceTypeContext } from '../ui/DeviceTypeContext';
import { iosLabel } from '../ui/iosModalStyles';
import { Skeleton, SkeletonBone } from '../ui/Skeleton';
import {
  RECEPTION_MODE_KEY,
  receptionFieldHintSlot,
  receptionFormCol,
  receptionFormCols,
  receptionFormRow2,
  receptionFormRow3,
  receptionPageGlass,
  receptionSectionHeader,
  receptionSectionShell,
  receptionSectionTitle,
} from '../views/receptionLayout';

type ReceptionMode = 'vehicle' | 'module';

/**
 * Texto real, invisível, com o brilho por cima: o osso fica com a largura e a
 * altura de linha exatas do rótulo em qualquer aparelho.
 */
function TextBone({ children }: { children: string }) {
  return (
    <span className="skeleton-shimmer inline-block max-w-full scale-y-75 truncate rounded-md align-top text-transparent">
      {children}
    </span>
  );
}

/** Texto que pode ocupar mais de uma linha: acompanha a quebra de linha do texto real. */
function ParagraphBone({ children }: { children: string }) {
  return (
    <span className="rounded bg-zinc-200/90 box-decoration-clone text-transparent dark:bg-white/[0.08]">
      {children}
    </span>
  );
}

function FieldBone({ label, hint = false }: { label: string; hint?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-col gap-2">
        <label className="ml-1 block h-4 truncate text-xs font-medium uppercase leading-4 tracking-wider">
          <TextBone>{label}</TextBone>
        </label>
        <SkeletonBone className="reception-skeleton-field h-12 w-full" />
      </div>
      {hint ? <p className={receptionFieldHintSlot}>{'\u00a0'}</p> : null}
    </div>
  );
}

function TextAreaBone({ label }: { label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label className="ml-1 block h-4 truncate text-xs font-medium uppercase leading-4 tracking-wider">
        <TextBone>{label}</TextBone>
      </label>
      <SkeletonBone className="reception-skeleton-textarea min-h-[120px] w-full" />
    </div>
  );
}

function FieldWithActionBone({
  label,
  action,
  actionClassName,
}: {
  label: string;
  action: string;
  actionClassName: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 flex-1">
          <FieldBone label={label} />
        </div>
        <div
          className={`skeleton-shimmer reception-skeleton-btn inline-flex h-12 shrink-0 items-center justify-center rounded-xl border border-transparent px-3 font-semibold text-transparent ${actionClassName}`}
        >
          <span className="h-4 w-4" />
          {action}
        </div>
      </div>
      <p className={receptionFieldHintSlot}>{'\u00a0'}</p>
    </div>
  );
}

function SectionHeaderBone({ title }: { title: string }) {
  return (
    <div className={receptionSectionHeader}>
      <h2 className={receptionSectionTitle}>
        <TextBone>{title}</TextBone>
      </h2>
      <span className="reception-clear-section-btn">
        <TextBone>Limpar Dados</TextBone>
      </span>
    </div>
  );
}

function DiagnosticAuthBone() {
  return (
    <div className="reception-diag-auth-card">
      <div className="reception-diag-auth-card__head">
        <p className="reception-diag-auth-card__title">
          <ParagraphBone>Autorização de diagnóstico técnico</ParagraphBone>
        </p>
        <span className="skeleton-shimmer reception-diag-auth-card__status text-transparent">
          Pendente
        </span>
      </div>
      <div className="reception-diag-auth-card__actions">
        <SkeletonBone className="reception-skeleton-diag-action h-10 w-full rounded-[10px]" />
      </div>
    </div>
  );
}

function VehicleFieldsBone() {
  return (
    <>
      <div className={receptionFormRow2}>
        <FieldWithActionBone label="Placa *" action="Buscar" actionClassName="gap-1.5 text-sm" />
        <FieldBone label="Km *" hint />
      </div>
      <div className={receptionFormRow2}>
        <FieldBone label="Marca / montadora" hint />
        <FieldBone label="Modelo (aparece no card)" hint />
      </div>
      <div className={receptionFormRow3}>
        <FieldBone label="Cor" />
        <FieldBone label="Ano / ano modelo" />
        <FieldBone label="Motor" />
      </div>
      <div className={receptionFormRow2}>
        <FieldBone label="Chassi" />
      </div>
    </>
  );
}

function ModuleFieldsBone() {
  return (
    <div className={receptionFormRow2}>
      <FieldBone label="Veículo" />
      <FieldBone label="Identificação da peça" />
      <div className="space-y-4 sm:col-span-2">
        <div>
          <label className={`${iosLabel} ml-1`}>
            <TextBone>Tipo de peça *</TextBone>
          </label>
          <SkeletonBone className="reception-skeleton-field mt-1 min-h-[46px] w-full rounded-2xl" />
        </div>
        <div>
          <label className={`${iosLabel} ml-1`}>
            <TextBone>Peça de *</TextBone>
          </label>
          <p className="mb-2 ml-1 text-[12px]">
            <ParagraphBone>Informe se o item é de automóvel ou de motocicleta.</ParagraphBone>
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="skeleton-shimmer reception-skeleton-btn rounded-2xl border border-transparent px-3 py-3 text-sm font-semibold"
              >
                {'\u00a0'}
              </div>
            ))}
          </div>
        </div>
        <TextAreaBone label="Motivo da entrada (opcional)" />
        <div className="flex items-start gap-3 rounded-2xl border border-zinc-200/90 bg-white/80 px-4 py-3 dark:border-white/[0.1] dark:bg-white/[0.04]">
          <SkeletonBone className="mt-0.5 h-4 w-4 shrink-0 rounded" />
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold">
              <TextBone>Peça em garantia</TextBone>
            </span>
            <span className="mt-0.5 block text-[12px]">
              <ParagraphBone>
                Marca a OS com a etiqueta Garantia no laboratório (não cria coluna à parte)
              </ParagraphBone>
            </span>
          </span>
        </div>
        <div>
          <label className={`${iosLabel} ml-1`}>
            <TextBone>Etapa inicial no quadro *</TextBone>
          </label>
          <div className="skeleton-shimmer reception-skeleton-btn mt-1 flex min-h-[46px] w-full items-center rounded-2xl border border-transparent px-3 py-2">
            <span className="inline-flex border border-transparent py-1.5 text-[14px] font-bold">
              {'\u00a0'}
            </span>
          </div>
          <p className="mt-1.5 text-[12px]">
            <ParagraphBone>
              Use Envio conserto quando a peça já vai direto para conserto externo, sem passar pelas
              etapas anteriores.
            </ParagraphBone>
          </p>
        </div>
        <div className="rounded-[1.25rem] border border-violet-200/80 bg-gradient-to-br from-violet-50/95 via-white to-zinc-50/90 p-4 dark:border-violet-500/25 dark:from-violet-950/35 dark:via-zinc-950/40 dark:to-zinc-950/20 sm:p-5">
          <div className="flex items-start gap-3">
            <SkeletonBone className="h-10 w-10 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1 text-[15px] font-bold tracking-tight">
              <TextBone>Bancada do laboratório</TextBone>
            </div>
            <SkeletonBone className="h-8 w-8 shrink-0" variant="circle" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PhotosBone({ mode, desktopShell }: { mode: ReceptionMode; desktopShell: boolean }) {
  const button = desktopShell
    ? 'min-h-[36px] rounded-xl'
    : 'min-h-[52px] rounded-2xl';
  return (
    <div className="space-y-3">
      <label className={`${iosLabel} ml-1`}>
        <TextBone>
          {mode === 'vehicle' ? 'Fotos do veículo (opcional)' : 'Fotos (opcional)'}
        </TextBone>
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <SkeletonBone className={`reception-skeleton-btn flex-1 ${button}`} />
        <SkeletonBone className={`reception-skeleton-btn flex-1 ${button}`} />
      </div>
    </div>
  );
}

function readStoredMode(): ReceptionMode {
  try {
    return localStorage.getItem(RECEPTION_MODE_KEY) === 'module' ? 'module' : 'vehicle';
  } catch {
    return 'vehicle';
  }
}

type ReceptionSkeletonProps = {
  /** Modo pedido por quem abriu o cadastro; sem ele, vale o último usado (como na página). */
  mode?: ReceptionMode | null;
  hidePageChrome?: boolean;
};

/** Placeholder do cadastro de veículos/peças — mesma estrutura e ordem da `ReceptionView`. */
export function ReceptionSkeleton({
  mode: requestedMode = null,
  hidePageChrome = false,
}: ReceptionSkeletonProps) {
  const desktopShell = useDesktopShellLayout();
  const { isSmartphone } = useDeviceTypeContext();
  const portrait = useTabletPhonePortraitFullscreen();
  const mode = requestedMode ?? readStoredMode();
  const isVehicle = mode === 'vehicle';
  const useShellPageScroll = hidePageChrome || desktopShell;
  const title = isVehicle ? 'Cadastro de Veículos' : 'Cadastro de Peças';

  return (
    <Skeleton
      label={`Carregando ${title}`}
      className={`pointer-events-none select-none ${desktopShell ? 'rda-native-reception ' : ''}${
        useShellPageScroll
          ? 'min-h-0 w-full flex-1 overflow-x-hidden'
          : 'h-full min-h-0 w-full overflow-hidden'
      } bg-gradient-to-b from-zinc-100/95 via-white/85 to-zinc-100/70 dark:from-zinc-950 dark:via-zinc-950/98 dark:to-zinc-900/90`}
    >
      <div
        aria-hidden
        className={`mx-auto w-full max-w-full ${
          hidePageChrome
            ? 'px-0 pb-4 pt-0 sm:px-1'
            : isSmartphone
              ? 'px-1.5 pb-10 pt-2'
              : 'px-3 pb-10 pt-3 sm:px-4 md:px-6 md:pb-12 md:pt-6'
        }`}
      >
        {!hidePageChrome ? (
          <header className="mb-5 flex items-center justify-between gap-3 sm:mb-6 lg:mb-8">
            <div
              className={`app-view-page-chrome flex min-w-0 items-center gap-3 sm:gap-3.5 ${
                desktopShell ? '' : 'pl-[3.25rem] sm:pl-14'
              }`}
            >
              <SkeletonBone className="h-14 w-14 shrink-0 rounded-[1.35rem]" />
              <div className="min-w-0 truncate text-[22px] font-semibold leading-none tracking-tight sm:text-[28px]">
                <TextBone>{title}</TextBone>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="skeleton-shimmer inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-transparent px-2.5 py-1.5 text-[12px] font-semibold text-transparent sm:gap-2 sm:px-3 sm:py-2 sm:text-[13px]">
                <span className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Histórico
              </div>
              {!desktopShell ? (
                <SkeletonBone className="h-11 w-11 shrink-0 rounded-2xl" />
              ) : null}
            </div>
          </header>
        ) : null}

        <div className={`${receptionPageGlass} overflow-x-clip`}>
          <div className="reception-intake-form relative z-10 box-border min-w-0 max-w-full">
            <div
              className={`${receptionSectionShell} w-full rounded-[calc(2rem-2px)] sm:rounded-[calc(2.25rem-2px)]`}
            >
              <div className="box-border min-w-0 max-w-full px-3 py-3 sm:px-5 sm:py-5 lg:px-6 lg:py-6">
                {!portrait && !desktopShell ? (
                  <div className="mb-4 flex justify-end">
                    <div className="skeleton-shimmer reception-skeleton-btn inline-flex items-center gap-2 rounded-xl border border-transparent px-3 py-2 text-[12px] font-semibold text-transparent">
                      <span className="h-4 w-4" />
                      Limpar ficha
                    </div>
                  </div>
                ) : null}

                <div className={receptionFormCols}>
                  <div className={`${portrait ? 'order-1' : 'order-2'} ${receptionFormCol}`}>
                    <SectionHeaderBone title="Dados do cliente" />
                    <FieldWithActionBone
                      label="Nome Completo *"
                      action="Buscar cliente"
                      actionClassName="gap-2 text-[13px]"
                    />
                    <div className={receptionFormRow2}>
                      <FieldBone label="Telefone *" hint />
                      <FieldBone label="CPF / CNPJ" hint />
                    </div>
                    <div className={receptionFormRow2}>
                      <FieldBone label="E-mail" />
                      <FieldBone label="CEP" />
                    </div>
                    <FieldBone label="Endereço" />
                    <div className={receptionFormRow2}>
                      <FieldBone label="Nº" />
                      <FieldBone label="Cidade" />
                    </div>
                    {desktopShell && isVehicle ? <DiagnosticAuthBone /> : null}
                  </div>

                  <div
                    className={
                      portrait ? 'order-2 flex flex-col gap-5' : `order-1 ${receptionFormCol}`
                    }
                  >
                    <div className={portrait ? 'order-4 flex flex-col gap-5' : 'contents'}>
                      <SectionHeaderBone
                        title={
                          !isVehicle
                            ? 'Peça e atendimento'
                            : portrait
                              ? 'Dados do veículo'
                              : 'Veículo e atendimento'
                        }
                      />
                      {isVehicle ? <VehicleFieldsBone /> : <ModuleFieldsBone />}
                    </div>

                    {isVehicle ? (
                      <div className={portrait ? 'order-2' : undefined}>
                        <TextAreaBone label="Queixa do cliente *" />
                      </div>
                    ) : null}

                    {!desktopShell && isVehicle ? (
                      <div className={portrait ? 'order-3' : undefined}>
                        <DiagnosticAuthBone />
                      </div>
                    ) : null}

                    <div className={portrait ? 'order-5 flex flex-col gap-5' : 'contents'}>
                      <PhotosBone mode={mode} desktopShell={desktopShell} />
                    </div>
                  </div>
                </div>

                <div className="box-border flex min-w-0 max-w-full justify-end pb-2 pt-5 sm:pb-1">
                  <div className="skeleton-shimmer reception-skeleton-submit flex min-w-0 max-w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-[15px] font-semibold text-transparent sm:min-w-[220px] sm:px-8">
                    Criar Ficha
                    <span className="h-4 w-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Skeleton>
  );
}
