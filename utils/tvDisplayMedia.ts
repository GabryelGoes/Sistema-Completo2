/** URL de imagem que qualquer navegador da TV consegue mostrar. */

const HEIC_EXT = /\.hei[cf](?:$|\?)/i;

export function isTvHeicMediaUrl(url: string | null | undefined): boolean {
  const value = String(url || "").trim();
  if (!value || value.startsWith("blob:") || value.startsWith("data:")) return false;
  return HEIC_EXT.test(value);
}

/** Converte HEIC do Storage para JPEG público, no host que serve a playlist. */
export function tvBrowserSafeMediaUrl(
  url: string | null | undefined,
  apiOrigin: string
): string | null {
  const value = String(url || "").trim();
  if (!value) return null;
  if (!isTvHeicMediaUrl(value)) return value;
  const origin = String(apiOrigin || "").replace(/\/+$/, "");
  return `${origin}/api/tv/heic-preview?url=${encodeURIComponent(value)}`;
}

export function tvBrowserSafeMediaPlaylist(
  urls: string[] | undefined,
  apiOrigin: string
): string[] {
  if (!urls) return [];
  return urls.map((url) => tvBrowserSafeMediaUrl(url, apiOrigin) || url);
}
