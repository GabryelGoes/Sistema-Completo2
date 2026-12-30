/** Alinhamento e tamanho de fonte dos slides de texto da TV. */

export type TvTextAlign = "left" | "center" | "right" | "justify";

export const TV_TEXT_ALIGNS: TvTextAlign[] = ["left", "center", "right", "justify"];

export const TV_TITLE_FONT_MIN = 28;
export const TV_TITLE_FONT_MAX = 140;
export const TV_TITLE_FONT_DEFAULT = 72;

export const TV_BODY_FONT_MIN = 16;
export const TV_BODY_FONT_MAX = 80;
export const TV_BODY_FONT_DEFAULT = 30;

export const TV_BODY_FULLSCREEN_MARKER = "[[tv_fullscreen_image]]";

const ALIGN_RE = /\[\[tv_text_align:(left|center|right|justify)\]\]/gi;
const TITLE_SIZE_RE = /\[\[tv_title_size:(\d{1,3})\]\]/gi;
const BODY_SIZE_RE = /\[\[tv_body_size:(\d{1,3})\]\]/gi;
/** Remove qualquer marcador interno, inclusive com valor inválido. */
const ANY_LAYOUT_RE = /\[\[tv_[a-z0-9_]+(?::[^\]\n]*)?\]\]/gi;

export type TvSlideLayout = {
  body: string;
  mediaFullscreen: boolean;
  textAlign: TvTextAlign;
  titleFontSize: number;
  bodyFontSize: number;
};

export function normalizeTvTextAlign(value: unknown): TvTextAlign {
  const s = String(value ?? "")
    .trim()
    .toLowerCase();
  if (s === "left" || s === "right" || s === "justify" || s === "center") return s;
  return "center";
}

export function normalizeTvFontSize(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (value == null || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function normalizeTvTitleFontSize(value: unknown): number {
  return normalizeTvFontSize(value, TV_TITLE_FONT_DEFAULT, TV_TITLE_FONT_MIN, TV_TITLE_FONT_MAX);
}

export function normalizeTvBodyFontSize(value: unknown): number {
  return normalizeTvFontSize(value, TV_BODY_FONT_DEFAULT, TV_BODY_FONT_MIN, TV_BODY_FONT_MAX);
}

function firstMatch(re: RegExp, text: string): string | null {
  re.lastIndex = 0;
  const m = re.exec(text);
  return m?.[1] ?? null;
}

/** Lê marcadores no body e devolve o texto limpo para a TV e o admin. */
export function parseTvSlideBody(raw: unknown): TvSlideLayout {
  const text = String(raw ?? "");
  const mediaFullscreen = text.includes(TV_BODY_FULLSCREEN_MARKER);
  const alignRaw = firstMatch(ALIGN_RE, text);
  const titleRaw = firstMatch(TITLE_SIZE_RE, text);
  const bodyRaw = firstMatch(BODY_SIZE_RE, text);
  let body = text;
  for (let prev = ""; prev !== body; ) {
    prev = body;
    body = body.replace(ANY_LAYOUT_RE, "");
  }
  body = body.trim();
  return {
    body,
    mediaFullscreen,
    textAlign: normalizeTvTextAlign(alignRaw),
    titleFontSize: titleRaw ? normalizeTvTitleFontSize(titleRaw) : TV_TITLE_FONT_DEFAULT,
    bodyFontSize: bodyRaw ? normalizeTvBodyFontSize(bodyRaw) : TV_BODY_FONT_DEFAULT,
  };
}

export function buildTvSlideBody(
  rawBody: unknown,
  layout: {
    mediaFullscreen?: boolean;
    textAlign?: unknown;
    titleFontSize?: unknown;
    bodyFontSize?: unknown;
  }
): string {
  const parsed = parseTvSlideBody(rawBody);
  const body = parsed.body;
  const mediaFullscreen = layout.mediaFullscreen === true;
  const textAlign = normalizeTvTextAlign(layout.textAlign ?? parsed.textAlign);
  const titleFontSize = normalizeTvTitleFontSize(layout.titleFontSize ?? parsed.titleFontSize);
  const bodyFontSize = normalizeTvBodyFontSize(layout.bodyFontSize ?? parsed.bodyFontSize);
  const markers: string[] = [];
  if (mediaFullscreen) markers.push(TV_BODY_FULLSCREEN_MARKER);
  if (textAlign !== "center") markers.push(`[[tv_text_align:${textAlign}]]`);
  if (titleFontSize !== TV_TITLE_FONT_DEFAULT) markers.push(`[[tv_title_size:${titleFontSize}]]`);
  if (bodyFontSize !== TV_BODY_FONT_DEFAULT) markers.push(`[[tv_body_size:${bodyFontSize}]]`);
  if (markers.length === 0) return body;
  return `${markers.join("\n")}${body ? `\n${body}` : ""}`;
}
