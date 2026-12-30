/** URLs de imagem da TV que o navegador consegue mostrar no preview e nas miniaturas. */

const HEIC_EXT = /\.hei[cf](?:$|\?)/i;

export function isTvHeicUrl(url: string | null | undefined): boolean {
  const value = String(url || '').trim();
  if (!value || value.startsWith('blob:') || value.startsWith('data:')) return false;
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

/** Arquivo que o navegador e a TV conseguem exibir, com URL local para o preview imediato. */
export async function prepareTvImageForPreview(
  file: File
): Promise<{ file: File; previewUrl: string }> {
  if (!isTvHeicFile(file)) {
    return { file, previewUrl: URL.createObjectURL(file) };
  }
  const body = new FormData();
  body.append('file', file);
  const response = await fetch('/api/tv/media/browser-image', {
    method: 'POST',
    body,
    cache: 'no-store',
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Não foi possível ler esta imagem.');
  }
  const blob = await response.blob();
  const jpeg = new File([blob], file.name.replace(/\.hei[cf]$/i, '.jpg') || 'imagem.jpg', {
    type: 'image/jpeg',
  });
  return { file: jpeg, previewUrl: URL.createObjectURL(jpeg) };
}
