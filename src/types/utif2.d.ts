declare module "utif2" {
  export interface UtifIfd {
    width?: number;
    height?: number;
    data?: Uint8Array;
    t256?: number[];
    t257?: number[];
    t258?: number[];
    t259?: number[];
    t274?: number[];
    [key: string]: unknown;
  }

  export function decode(buffer: ArrayBuffer): UtifIfd[];
  export function decodeImage(
    buffer: ArrayBuffer,
    ifd: UtifIfd,
    ifds?: UtifIfd[]
  ): void;
  export function toRGBA8(ifd: UtifIfd): Uint8Array;
  export function encodeImage(
    rgba: ArrayBuffer | Uint8Array,
    w: number,
    h: number,
    metadata?: Record<string, unknown>
  ): ArrayBuffer;
}
