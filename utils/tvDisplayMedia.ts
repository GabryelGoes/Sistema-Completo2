/** URL de imagem que qualquer navegador da TV consegue mostrar. */

const HEIC_EXT = /\.hei[cf](?:$|[?#])/i;
const HEIC_PREVIEW_PATH = "/api/tv/heic-preview";

export function isTvHeicMediaUrl(url: string | null | undefined): boolean {
  const value = String(url || "").trim();
  if (!value || value.startsWith("blob:") || value.startsWith("data:")) return false;
  return HEIC_EXT.test(value);
}

/** Devolve a URL original guardada no banco quando recebe a URL de exibição. */
export function tvStoredMediaUrl(url: string): string {
  const value = url.trim();
  if (!value.includes(HEIC_PREVIEW_PATH)) return value;
  try {
    const parsed = new URL(value, "https://sistema-rda.com");
    if (parsed.pathname !== HEIC_PREVIEW_PATH) return value;
    const source = parsed.searchParams.get("url")?.trim();
    return source && isTvHeicMediaUrl(source) ? source : value;
  } catch {
    return value;
  }
}

/** Converte HEIC do Storage para JPEG público, no host que serve a playlist. */
export function tvBrowserSafeMediaUrl(
  url: string | null | undefined,
  apiOrigin: string,
  canConvert: (source: string) => boolean = () => true
): string | null {
  const value = tvStoredMediaUrl(String(url || ""));
  if (!value) return null;
  if (!isTvHeicMediaUrl(value) || !canConvert(value)) return value;
  const origin = String(apiOrigin || "").replace(/\/+$/, "");
  return `${origin}${HEIC_PREVIEW_PATH}?url=${encodeURIComponent(value)}`;
}

export function tvBrowserSafeMediaPlaylist(
  urls: string[] | undefined,
  apiOrigin: string,
  canConvert?: (source: string) => boolean
): string[] {
  if (!urls) return [];
  return urls.map((url) => tvBrowserSafeMediaUrl(url, apiOrigin, canConvert) || url);
}

/** Origem pública da API a partir dos cabeçalhos da requisição (Vercel ou servidor local). */
export function tvPublicApiOrigin(
  headers: Record<string, string | string[] | undefined>,
  opts: { secure?: boolean; onVercel?: boolean; vercelHost?: string } = {}
): string {
  const first = (v: string | string[] | undefined) =>
    String((Array.isArray(v) ? v[0] : v) || "").split(",")[0].trim();
  const valid = (h: string) => /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(h);
  const host =
    [first(headers["x-forwarded-host"]), first(headers.host), opts.vercelHost || ""].find(valid) ||
    "sistema-rda.com";
  const forwarded = first(headers["x-forwarded-proto"]).toLowerCase();
  const local = /^(localhost|127\.|10\.|192\.168\.|\[)/i.test(host);
  let proto = forwarded === "http" || forwarded === "https" ? forwarded : opts.secure ? "https" : "http";
  if (opts.onVercel || host === "sistema-rda.com" || (!forwarded && !local && host.endsWith(".vercel.app"))) {
    proto = "https";
  }
  return `${proto}://${host}`;
}
