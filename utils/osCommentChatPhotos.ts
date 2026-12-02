/** Metadados de fotos anexadas a um comentário do chat da OS. */
export type OsChatPhotoRef = {
  path: string;
  name: string;
  /**
   * `arquivos` = referência a foto já existente em Arquivos (sem reupload).
   * `upload` / omitido = foto enviada pelo chat (salva em Arquivos).
   */
  source?: 'arquivos' | 'upload';
};

/** MIME interno para arrastar foto de Arquivos → chat (PC). */
export const OS_PHOTO_REF_DRAG_MIME = 'application/x-rei-os-photo-ref';

const MARKER_RE = /<!--os-chat-photos:([\s\S]*?)-->/g;

/** Serializa fotos no texto do comentário (persistido no banco). */
export function appendOsChatPhotosMarker(text: string, photos: OsChatPhotoRef[]): string {
  const cleaned = stripOsChatPhotosMarker(text).trim();
  if (!photos.length) return cleaned;
  const payload = JSON.stringify(
    photos
      .map((p) => {
        const path = String(p.path || '').trim();
        const name = String(p.name || '').trim() || 'foto.jpg';
        const source = p.source === 'arquivos' ? 'arquivos' : p.source === 'upload' ? 'upload' : undefined;
        return source ? { path, name, source } : { path, name };
      })
      .filter((p) => p.path)
  );
  if (payload === '[]') return cleaned;
  return cleaned ? `${cleaned}\n\n<!--os-chat-photos:${payload}-->` : `<!--os-chat-photos:${payload}-->`;
}

/** Remove o bloco de fotos do texto (para exibir/editar só a mensagem). */
export function stripOsChatPhotosMarker(text: string): string {
  return String(text || '')
    .replace(MARKER_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Extrai fotos embutidas no texto do comentário. */
export function parseOsChatPhotosFromText(text: string): OsChatPhotoRef[] {
  const raw = String(text || '');
  const out: OsChatPhotoRef[] = [];
  const seen = new Set<string>();
  for (const match of raw.matchAll(MARKER_RE)) {
    const json = (match[1] || '').trim();
    if (!json) continue;
    try {
      const parsed = JSON.parse(json) as unknown;
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const path = String((item as { path?: unknown }).path ?? '').trim();
        if (!path || seen.has(path)) continue;
        seen.add(path);
        const name = String((item as { name?: unknown }).name ?? '').trim() || 'foto.jpg';
        const sourceRaw = String((item as { source?: unknown }).source ?? '').trim();
        const source =
          sourceRaw === 'arquivos' ? 'arquivos' : sourceRaw === 'upload' ? 'upload' : undefined;
        out.push(source ? { path, name, source } : { path, name });
      }
    } catch {
      /* ignore malformed */
    }
  }
  return out;
}

export type OsPhotoDragPayload = OsChatPhotoRef & {
  url?: string;
};

/** Lê payload de drag de foto dos Arquivos. */
export function parseOsPhotoDragPayload(raw: string | null | undefined): OsPhotoDragPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const path = String((parsed as { path?: unknown }).path ?? '').trim();
    if (!path) return null;
    const name = String((parsed as { name?: unknown }).name ?? '').trim() || 'foto.jpg';
    const url = String((parsed as { url?: unknown }).url ?? '').trim() || undefined;
    return { path, name, source: 'arquivos', url };
  } catch {
    return null;
  }
}
