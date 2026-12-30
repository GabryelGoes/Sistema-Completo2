import type { TvScope } from '../services/apiService';

/** Domínio em que a TV da oficina é exibida (Pátio e Laboratório). */
export const TV_LIVE_DISPLAY_ORIGIN = 'https://patio-view.vercel.app';

export const TV_LIVE_API_ORIGIN = 'https://sistema-rda.com';

export function tvLiveDisplayMode(scope: TvScope): 'patio' | 'laboratorio' {
  return scope === 'laboratorio' ? 'laboratorio' : 'patio';
}

/** URL pública da TV física. O Laboratório usa o mesmo domínio com `mode=laboratorio`. */
export function tvLiveDisplayPublicUrl(scope: TvScope): string {
  return `${TV_LIVE_DISPLAY_ORIGIN}/?mode=${tvLiveDisplayMode(scope)}`;
}

/** Preview da administração: mesma tela da TV, servida na origem do app para as setas de página. */
export function tvLivePreviewSrc(scope: TvScope): string {
  return `/api/tv/live-preview?mode=${tvLiveDisplayMode(scope)}`;
}
