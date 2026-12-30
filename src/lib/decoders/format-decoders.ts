import {
  isHeicFile,
  isPsdFile,
  isTiffFile,
} from "@/lib/media-utils";

export const MAX_DECODE_SIDE = 8192;
export const MAX_DECODE_PIXELS = 40_000_000;

export interface DecodedRgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function assertSafeDimensions(width: number, height: number, label: string) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error(`${label} has invalid image dimensions.`);
  }
  if (
    width > MAX_DECODE_SIDE ||
    height > MAX_DECODE_SIDE ||
    width * height > MAX_DECODE_PIXELS
  ) {
    throw new Error(
      `${label} dimensions (${width}×${height}) exceed the safe browser memory limit (${MAX_DECODE_SIDE}px max).`
    );
  }
}

export function hasPsdSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x38 && // 8
    bytes[1] === 0x42 && // B
    bytes[2] === 0x50 && // P
    bytes[3] === 0x53 // S
  );
}

export function hasTiffSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  const littleEndian =
    bytes[0] === 0x49 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x2a &&
    bytes[3] === 0x00;
  const bigEndian =
    bytes[0] === 0x4d &&
    bytes[1] === 0x4d &&
    bytes[2] === 0x00 &&
    bytes[3] === 0x2a;
  return littleEndian || bigEndian;
}

export function hasHeicSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp !== "ftyp") return false;
  const brand = String.fromCharCode(
    bytes[8],
    bytes[9],
    bytes[10],
    bytes[11]
  ).toLowerCase();
  return ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand);
}

/**
 * Lazy-loaded TIFF decoder using `utif2` (MIT, pure JS, worker-safe).
 */
export async function decodeTiffBuffer(
  buffer: ArrayBuffer
): Promise<DecodedRgbaImage> {
  const UTIF = await import("utif2");
  const ifds = UTIF.decode(buffer);
  const page = ifds.find((item) => item.t256 && item.t257) ?? ifds[0];
  if (!page || !page.t256 || !page.t257) {
    throw new Error("TIFF file contains no readable image pages.");
  }

  const width = page.t256[0];
  const height = page.t257[0];
  assertSafeDimensions(width, height, "TIFF");

  UTIF.decodeImage(buffer, page, ifds);
  const rgba = UTIF.toRGBA8(page);
  return {
    width,
    height,
    data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength),
  };
}

/**
 * Lazy-loaded PSD flat-composite decoder using `ag-psd` (MIT).
 * Skips layer pixels & thumbnails to stay fast and memory-safe on large files.
 */
export async function decodePsdBuffer(
  buffer: ArrayBuffer
): Promise<DecodedRgbaImage> {
  const { readPsd, initializeCanvas } = await import("ag-psd");
  // ag-psd checks `typeof document` at import time; initialize for Web Workers (OffscreenCanvas)
  if (typeof document === "undefined") {
    initializeCanvas(
      (width, height) => {
        if (typeof OffscreenCanvas !== "undefined") {
          return new OffscreenCanvas(
            width,
            height
          ) as unknown as HTMLCanvasElement;
        }
        throw new Error("Canvas is unavailable in this environment.");
      },
      (width, height) =>
        typeof ImageData !== "undefined"
          ? new ImageData(width, height)
          : ({
              width,
              height,
              colorSpace: "srgb",
              data: new Uint8ClampedArray(width * height * 4),
            } as ImageData)
    );
  }
  let psd;
  try {
    psd = readPsd(buffer, {
      skipLayerImageData: true,
      skipThumbnail: true,
      useImageData: true,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Unsupported PSD format.";
    throw new Error(`Could not read PSD file: ${detail}`);
  }

  if (!psd.imageData) {
    throw new Error(
      "This PSD has no flattened composite preview saved. Re-save in Photoshop with 'Maximize Compatibility' enabled."
    );
  }

  assertSafeDimensions(psd.imageData.width, psd.imageData.height, "PSD");
  return {
    width: psd.imageData.width,
    height: psd.imageData.height,
    data: new Uint8ClampedArray(
      psd.imageData.data.buffer,
      psd.imageData.data.byteOffset,
      psd.imageData.data.byteLength
    ),
  };
}

/**
 * Lazy-loaded HEIC/HEIF decoder via `heic-decode` -> `libheif-js` (LGPL-3.0, single-threaded WASM).
 * Called ONLY when native browser decoding fails (e.g. non-Safari browsers).
 */
export async function decodeHeicBuffer(
  bytes: Uint8Array
): Promise<DecodedRgbaImage> {
  const heicDecodeMod = await import("heic-decode");
  const decodeFn = heicDecodeMod.default;
  const decoded = await decodeFn({ buffer: bytes });
  assertSafeDimensions(decoded.width, decoded.height, "HEIC");
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data),
  };
}

export async function decodeSpecialFormatBlob(
  blob: Blob,
  name: string
): Promise<DecodedRgbaImage | null> {
  const fileLike = { type: blob.type, name };
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (isPsdFile(fileLike) || hasPsdSignature(bytes)) {
    return decodePsdBuffer(buffer);
  }
  if (isTiffFile(fileLike) || hasTiffSignature(bytes)) {
    return decodeTiffBuffer(buffer);
  }
  if (isHeicFile(fileLike) || hasHeicSignature(bytes)) {
    return decodeHeicBuffer(bytes);
  }
  return null;
}
