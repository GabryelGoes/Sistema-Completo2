declare module 'heic-convert' {
  type ConvertInput = {
    buffer: ArrayBuffer | Uint8Array | Buffer;
    format: 'JPEG' | 'PNG';
    quality?: number;
  };
  function convert(input: ConvertInput): Promise<ArrayBuffer>;
  export default convert;
}
