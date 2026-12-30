/** URLs de imagem da TV que o navegador consegue mostrar no preview e nas miniaturas. */

const HEIC_EXT = /\.hei[cf](?:$|[?#])/i;

export function isTvHeicUrl(url: string | null | undefined): boolean {
  const value = String(url || '').trim();
  if (!value || value.startsWith('blob:') || value.startsWith('data:')) return false;
  if (value.includes('/api/tv/heic-preview?')) return false;
  return HEIC_EXT.test(value);
}

export function isTvHeicFile(file: Pick<File, 'type' | 'name'>): boolean {
  const type = String(file.type || '').toLowerCase();
  if (type === 'image/heic' || type === 'image/heif' || type === 'image/heic-sequence') return true;
  return /\.hei[cf]$/i.test(file.name || '');
}

/** Converte HEIC já salvo no Storage para JPEG, via rota local do preview. */
export function tvPreviewMediaUrl(url: string | null | undefined): string | null {
  const value = String(url || '').trim();
  if (!value) return null;
  if (value.includes('/api/tv/heic-preview?')) return value;
  if (!isTvHeicUrl(value)) return value;
  return `/api/tv/heic-preview?url=${encodeURIComponent(value)}`;
}

export function tvPreviewMediaPlaylist(urls: string[] | undefined): string[] | undefined {
  if (!urls) return urls;
  return urls.map((url) => tvPreviewMediaUrl(url) || url);
}

/**
 * Arquivo para envio e URL local para o preview imediato.
 * HEIC segue direto para o Storage (sem o limite de 4,5 MB da Vercel) e é convertido
 * uma única vez no servidor; o preview usa o JPEG gravado.
 */
export function prepareTvImageForPreview(file: File): { file: File; previewUrl: string } {
  if (isTvHeicFile(file)) return { file, previewUrl: '' };
  return { file, previewUrl: URL.createObjectURL(file) };
}
