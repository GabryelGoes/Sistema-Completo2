import jpeg from 'jpeg-js';
import { decode, decodePreview, readInfo } from 'heifer-js';

const ALLOWED_HOST_SUFFIX = '.supabase.co';

/** Lado maior suficiente para uma TV Full HD, inclusive em fotos verticais. */
const MAX_EDGE = 2560;
/** Acima disso a foto é decodificada já reduzida, para poupar tempo e memória da função. */
const FULL_DECODE_MAX_PIXELS = 16_000_000;
export const TV_HEIC_MAX_INPUT_BYTES = 60 * 1024 * 1024;
/** A Vercel recusa respostas de função acima de 4,5 MB. */
export const TV_HEIC_MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

type RgbaImage = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };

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

/** Detecta HEIC pelo conteúdo, mesmo quando o arquivo vem com outra extensão. */
export function isHeicBuffer(input: Buffer): boolean {
  if (input.length < 16 || input.toString('latin1', 4, 8) !== 'ftyp') return false;
  const end = Math.min(input.length, input.readUInt32BE(0), 256);
  const brands: string[] = [];
  for (let i = 8; i + 4 <= end; i += 4) if (i !== 12) brands.push(input.toString('latin1', i, i + 4));
  if (brands[0] === 'avif' || brands[0] === 'avis') return false;
  return brands.some((b) => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'].includes(b));
}

function downscale(img: RgbaImage, maxEdge: number): RgbaImage {
  const scale = maxEdge / Math.max(img.width, img.height);
  if (scale >= 1) return img;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const out = new Uint8ClampedArray(width * height * 4);
  const src = img.data;
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * img.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * img.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * img.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * img.width) / width));
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = y0; sy < y1; sy++) {
        let i = (sy * img.width + x0) * 4;
        for (let sx = x0; sx < x1; sx++, i += 4) {
          r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3];
        }
      }
      const n = (y1 - y0) * (x1 - x0);
      const o = (y * width + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
    }
  }
  return { width, height, data: out };
}

/** JPEG não tem transparência: compõe sobre preto, o fundo da TV. */
function flattenAlpha(img: RgbaImage) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 255) continue;
    d[i] = (d[i] * a) / 255;
    d[i + 1] = (d[i + 1] * a) / 255;
    d[i + 2] = (d[i + 2] * a) / 255;
    d[i + 3] = 255;
  }
}

/**
 * Converte HEIC em JPEG sRGB. O decodificador aplica o perfil de cor do arquivo
 * (Display P3 do iPhone, por exemplo), então o JPEG sai com as cores do original.
 */
export async function convertHeicBufferToJpeg(input: Buffer): Promise<Buffer> {
  if (input.length > TV_HEIC_MAX_INPUT_BYTES) throw new Error('Imagem HEIC grande demais para converter.');
  const bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const info = await readInfo(bytes);
  const decoded =
    info.width * info.height > FULL_DECODE_MAX_PIXELS
      ? await decodePreview(bytes, { maxWidth: MAX_EDGE, maxHeight: MAX_EDGE })
      : await decode(bytes);
  let img = downscale(decoded, MAX_EDGE);
  if (info.hasAlpha) flattenAlpha(img);

  for (let attempt = 0; attempt < 6; attempt++) {
    const quality = attempt === 0 ? 90 : 82;
    const output = jpeg.encode({ width: img.width, height: img.height, data: img.data }, quality).data;
    if (output.length <= TV_HEIC_MAX_OUTPUT_BYTES) return Buffer.from(output);
    if (attempt > 0) img = downscale(img, Math.round(Math.max(img.width, img.height) * 0.75));
  }
  throw new Error('Não foi possível reduzir a imagem convertida.');
}
