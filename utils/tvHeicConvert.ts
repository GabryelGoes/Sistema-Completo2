import convert from 'heic-convert';

const ALLOWED_HOST_SUFFIX = '.supabase.co';

export function isAllowedTvHeicSource(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    if (!url.hostname.endsWith(ALLOWED_HOST_SUFFIX)) return false;
    return /\.hei[cf]$/i.test(url.pathname);
  } catch {
    return false;
  }
}

export async function convertHeicBufferToJpeg(input: Buffer): Promise<Buffer> {
  const output = await convert({
    buffer: input,
    format: 'JPEG',
    quality: 0.92,
  });
  return Buffer.from(output);
}
