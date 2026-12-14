/**
 * Snapshot síncrono do layout do quadro (Pátio / Laboratório).
 * Usa as mesmas chaves de localStorage e as mesmas regras de dispositivo
 * que PatioView — o skeleton lê isto enquanto os dados ainda carregam.
 */

import {
  BOARD_PORTRAIT_HSCROLL_ZOOM_MULT,
} from './patioBoardGlassCard';
import {
  boardCardZoomPrefersDenseGrid,
  boardCardZoomValueFromStep,
  getDefaultBoardCardZoomStepIndex,
  gridColumnCountFromStep,
  isTrelloLikeBoardMode,
  readBoardCardZoomStepIndex,
  readGridColumnCountStepIndex,
  readTrelloColumnWidthStepIndex,
  trelloColumnWidthRemFromStep,
  type BoardCardZoomScope,
} from './boardCardZoomPrefs';
import { isDesktopPcLayout, resolveDeviceType, type DeviceType } from './deviceType';
import { DESKTOP_SHELL_MIN_WIDTH } from '../hooks/useDesktopShell';

export type PatioBoardLayoutMode = 'lista' | 'standard' | 'trello' | 'by_mechanic' | 'recent_first';

export type PatioBoardLayoutSnapshot = {
  isModuleMode: boolean;
  scope: BoardCardZoomScope;
  layoutMode: PatioBoardLayoutMode;
  deviceType: DeviceType;
  viewportWidth: number;
  desktopShell: boolean;
  isSmartphone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isPcLayout: boolean;
  isPortrait: boolean;
  boardPanoramic: boolean;
  gridColumnCount: number;
  trelloColumnRem: number;
  zoomGrid: number;
  zoomHscroll: number;
};

function readStoredLayoutMode(
  isModuleMode: boolean,
  desktopShell: boolean
): PatioBoardLayoutMode {
  const defaultMode: PatioBoardLayoutMode = isModuleMode ? 'lista' : 'standard';
  const key = isModuleMode
    ? desktopShell
      ? 'patio-board-layout-module-v2'
      : 'patio-board-layout-module-touch-v1'
    : desktopShell
      ? 'patio-board-layout-vehicle'
      : 'patio-board-layout-vehicle-touch-v1';
  try {
    const raw = localStorage.getItem(key);
    let mode: PatioBoardLayoutMode =
      raw === 'lista' ||
      raw === 'trello' ||
      raw === 'by_mechanic' ||
      raw === 'recent_first' ||
      raw === 'standard'
        ? raw
        : defaultMode;
    if (!desktopShell && (mode === 'trello' || mode === 'by_mechanic')) {
      mode = isModuleMode ? 'lista' : 'standard';
    }
    return mode;
  } catch {
    return defaultMode;
  }
}

function boardZoomFor(
  zoomStep: number,
  opts: { isPortrait: boolean; desktopShell: boolean; variant: 'grid' | 'hscroll' }
): number {
  let z = boardCardZoomValueFromStep(zoomStep);
  if (opts.isPortrait) z = Math.min(z, 0.78);
  if (opts.variant === 'hscroll' && opts.isPortrait) {
    z *= BOARD_PORTRAIT_HSCROLL_ZOOM_MULT;
  }
  if (opts.desktopShell) z *= 0.9;
  return z;
}

/** Lê preferências e geometria atuais do quadro, inclusive com API ainda pendente. */
export function readPatioBoardLayoutSnapshot(isModuleMode: boolean): PatioBoardLayoutSnapshot {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const deviceType = resolveDeviceType(viewportWidth);
  const desktopShell = isDesktopPcLayout(deviceType, viewportWidth, DESKTOP_SHELL_MIN_WIDTH);
  const isSmartphone = deviceType === 'smartphone';
  const isTablet = deviceType === 'tablet';
  const isDesktop = deviceType === 'desktop';
  const isPcLayout = desktopShell || (isDesktop && viewportWidth >= 1024);
  const isPortrait =
    typeof window !== 'undefined' ? window.matchMedia('(orientation: portrait)').matches : false;
  const scope: BoardCardZoomScope = isModuleMode ? 'patio-module' : 'patio-vehicle';
  const layoutMode = readStoredLayoutMode(isModuleMode, desktopShell);

  let zoomStep = getDefaultBoardCardZoomStepIndex(scope, layoutMode);
  let gridStep = readGridColumnCountStepIndex(scope, layoutMode);
  let trelloStep = readTrelloColumnWidthStepIndex(scope, layoutMode);
  try {
    zoomStep = readBoardCardZoomStepIndex(scope, layoutMode);
    gridStep = readGridColumnCountStepIndex(scope, layoutMode);
    trelloStep = readTrelloColumnWidthStepIndex(scope, layoutMode);
  } catch {
    /* defaults já aplicados */
  }

  const zoomValue = boardCardZoomValueFromStep(zoomStep);
  return {
    isModuleMode,
    scope,
    layoutMode,
    deviceType,
    viewportWidth,
    desktopShell,
    isSmartphone,
    isTablet,
    isDesktop,
    isPcLayout,
    isPortrait,
    boardPanoramic: boardCardZoomPrefersDenseGrid(zoomValue),
    gridColumnCount: Math.max(3, Math.min(6, gridColumnCountFromStep(gridStep))),
    trelloColumnRem: trelloColumnWidthRemFromStep(trelloStep),
    zoomGrid: boardZoomFor(zoomStep, { isPortrait, desktopShell, variant: 'grid' }),
    zoomHscroll: boardZoomFor(zoomStep, { isPortrait, desktopShell, variant: 'hscroll' }),
  };
}

export function patioBoardGridClassName(snap: PatioBoardLayoutSnapshot): string {
  return `relative z-0 grid items-start gap-3 sm:gap-3.5 ${
    snap.isSmartphone
      ? ''
      : 'perspective-[1400px] transition-[gap] duration-500 ease-[cubic-bezier(0.34,1.35,0.25,1)] motion-reduce:transition-none'
  } ${
    snap.isPortrait
      ? snap.boardPanoramic
        ? 'grid-cols-2 portrait:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2'
      : ''
  }`;
}

export function patioBoardGridTemplateStyle(
  snap: PatioBoardLayoutSnapshot
): { gridTemplateColumns: string } | undefined {
  if (!snap.isPortrait || snap.isPcLayout) {
    return { gridTemplateColumns: `repeat(${snap.gridColumnCount}, minmax(0, 1fr))` };
  }
  return undefined;
}

export function isPatioBoardGridLayout(mode: PatioBoardLayoutMode): boolean {
  return mode === 'standard' || mode === 'recent_first';
}

export { isTrelloLikeBoardMode };
