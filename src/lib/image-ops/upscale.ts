import type { UpscaleScale } from "@/types/studio";

export const ESRGAN_MODEL_COMMIT = "488e5dda07333179f229a6205d92135eea4c25e9";
export const ESRGAN_MODEL_URL = `https://huggingface.co/Heliosoph/realesrgan-onnx/resolve/${ESRGAN_MODEL_COMMIT}/realesr-general-x4v3.onnx`;
export const ESRGAN_MODEL_BYTES = 4_871_181;
export const ESRGAN_MODEL_SHA256 =
  "09b757accd747d7e423c1d352b3e8f23e77cc5742d04bae958d4eb8082b76fa4";

export const MAX_UPSCALE_SIDE = 4096;
export const MAX_UPSCALE_PIXELS = 16_777_216; // 4096x4096

export interface UpscaleTile {
  /** Destination region inside original input coordinates (no overlap) */
  coreX: number;
  coreY: number;
  coreW: number;
  coreH: number;
  /** Padded input region passed to ONNX model */
  padX: number;
  padY: number;
  padW: number;
  padH: number;
  /** Offset of core region inside the padded tile */
  innerOffsetX: number;
  innerOffsetY: number;
}

export function computeUpscaleOutputSize(
  srcW: number,
  srcH: number,
  scale: UpscaleScale
): { width: number; height: number; capped: boolean; effectiveScale: number } {
  let outW = Math.round(srcW * scale);
  let outH = Math.round(srcH * scale);
  let capped = false;

  if (
    outW > MAX_UPSCALE_SIDE ||
    outH > MAX_UPSCALE_SIDE ||
    outW * outH > MAX_UPSCALE_PIXELS
  ) {
    const ratio = Math.min(
      MAX_UPSCALE_SIDE / outW,
      MAX_UPSCALE_SIDE / outH,
      Math.sqrt(MAX_UPSCALE_PIXELS / (outW * outH))
    );
    outW = Math.max(1, Math.round(outW * ratio));
    outH = Math.max(1, Math.round(outH * ratio));
    capped = true;
  }

  return {
    width: Math.max(1, outW),
    height: Math.max(1, outH),
    capped,
    effectiveScale: outW / Math.max(1, srcW),
  };
}

/**
 * Partitions an image of size (width x height) into overlapping tiles so
 * tiled super-resolution runs cleanly inside desktop and mobile RAM limits.
 */
export function planUpscaleTiles(
  width: number,
  height: number,
  tileSize = 160,
  overlap = 12
): UpscaleTile[] {
  const safeTile = Math.max(16, Math.round(tileSize));
  const safeOverlap = Math.max(0, Math.min(Math.floor(safeTile / 3), Math.round(overlap)));
  const tiles: UpscaleTile[] = [];

  for (let y = 0; y < height; y += safeTile) {
    const coreH = Math.min(safeTile, height - y);
    for (let x = 0; x < width; x += safeTile) {
      const coreW = Math.min(safeTile, width - x);
      const padX = Math.max(0, x - safeOverlap);
      const padY = Math.max(0, y - safeOverlap);
      const padRight = Math.min(width, x + coreW + safeOverlap);
      const padBottom = Math.min(height, y + coreH + safeOverlap);

      tiles.push({
        coreX: x,
        coreY: y,
        coreW,
        coreH,
        padX,
        padY,
        padW: padRight - padX,
        padH: padBottom - padY,
        innerOffsetX: x - padX,
        innerOffsetY: y - padY,
      });
    }
  }

  return tiles;
}

/**
 * Extracts a padded RGBA tile into an NCHW float32 RGB tensor scaled to [0, 1]
 * matching `realesr-general-x4v3.onnx` (`[1, 3, height, width]`, float32).
 */
export function rgbaTileToNchwFloat32(
  srcRgba: Uint8ClampedArray,
  srcW: number,
  tile: UpscaleTile
): Float32Array {
  const { padX, padY, padW, padH } = tile;
  const plane = padW * padH;
  const tensor = new Float32Array(3 * plane);

  for (let y = 0; y < padH; y += 1) {
    const rowSrc = ((padY + y) * srcW + padX) * 4;
    const rowDst = y * padW;
    for (let x = 0; x < padW; x += 1) {
      const s = rowSrc + x * 4;
      const d = rowDst + x;
      tensor[d] = srcRgba[s] / 255;
      tensor[plane + d] = srcRgba[s + 1] / 255;
      tensor[plane * 2 + d] = srcRgba[s + 2] / 255;
    }
  }

  return tensor;
}

/**
 * Converts an NCHW float32 RGB output tensor (`[1, 3, outH, outW]`) into RGBA uint8,
 * clamping out-of-range predictions cleanly to [0, 255].
 */
export function nchwFloat32ToRgba(
  tensor: Float32Array,
  outW: number,
  outH: number
): Uint8ClampedArray {
  const plane = outW * outH;
  const rgba = new Uint8ClampedArray(plane * 4);
  for (let i = 0; i < plane; i += 1) {
    const r = tensor[i];
    const g = tensor[plane + i];
    const b = tensor[plane * 2 + i];
    const d = i * 4;
    rgba[d] = Math.max(0, Math.min(255, Math.round(r * 255)));
    rgba[d + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    rgba[d + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    rgba[d + 3] = 255;
  }
  return rgba;
}

/**
 * Blends an upscaled tile into float RGBA + weight accumulators using linear
 * feather weights inside overlap regions (no dark or stretched borders).
 */
export function blendTileIntoAccumulator(
  accRgba: Float32Array,
  accWeight: Float32Array,
  fullOutW: number,
  fullOutH: number,
  tileRgba: Uint8ClampedArray,
  tile: UpscaleTile,
  modelScale = 4,
  featherPx = 16
): void {
  const tileOutW = tile.padW * modelScale;
  const tileOutH = tile.padH * modelScale;
  const dstBaseX = tile.padX * modelScale;
  const dstBaseY = tile.padY * modelScale;

  const hasLeftEdge = tile.padX > 0;
  const hasTopEdge = tile.padY > 0;
  const hasRightEdge = dstBaseX + tileOutW < fullOutW;
  const hasBottomEdge = dstBaseY + tileOutH < fullOutH;

  for (let y = 0; y < tileOutH; y += 1) {
    let wy = 1;
    if (featherPx > 0) {
      if (hasTopEdge && y < featherPx) wy = Math.min(wy, (y + 1) / (featherPx + 1));
      if (hasBottomEdge && tileOutH - 1 - y < featherPx) {
        wy = Math.min(wy, (tileOutH - y) / (featherPx + 1));
      }
    }

    const dstY = dstBaseY + y;
    for (let x = 0; x < tileOutW; x += 1) {
      let wx = 1;
      if (featherPx > 0) {
        if (hasLeftEdge && x < featherPx) wx = Math.min(wx, (x + 1) / (featherPx + 1));
        if (hasRightEdge && tileOutW - 1 - x < featherPx) {
          wx = Math.min(wx, (tileOutW - x) / (featherPx + 1));
        }
      }

      const w = Math.max(0.001, wx * wy);
      const sIdx = (y * tileOutW + x) * 4;
      const dPix = dstY * fullOutW + (dstBaseX + x);
      const dIdx = dPix * 4;

      accRgba[dIdx] += tileRgba[sIdx] * w;
      accRgba[dIdx + 1] += tileRgba[sIdx + 1] * w;
      accRgba[dIdx + 2] += tileRgba[sIdx + 2] * w;
      accRgba[dIdx + 3] += 255 * w;
      accWeight[dPix] += w;
    }
  }
}

export function finalizeAccumulator(
  accRgba: Float32Array,
  accWeight: Float32Array,
  outW: number,
  outH: number
): Uint8ClampedArray {
  const count = outW * outH;
  const result = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i += 1) {
    const w = accWeight[i] > 0 ? accWeight[i] : 1;
    const d = i * 4;
    result[d] = Math.max(0, Math.min(255, Math.round(accRgba[d] / w)));
    result[d + 1] = Math.max(0, Math.min(255, Math.round(accRgba[d + 1] / w)));
    result[d + 2] = Math.max(0, Math.min(255, Math.round(accRgba[d + 2] / w)));
    result[d + 3] = 255;
  }
  return result;
}

/**
 * Pure Catmull-Rom bicubic fallback resizer (works identically in Workers and Node tests).
 */
function cubicWeight(t: number): number {
  const a = -0.5;
  const at = Math.abs(t);
  if (at <= 1) return (a + 2) * at * at * at - (a + 3) * at * at + 1;
  if (at < 2) return a * at * at * at - 5 * a * at * at + 8 * a * at - 4 * a;
  return 0;
}

export function bicubicResizeRgba(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;

  for (let y = 0; y < dstH; y += 1) {
    const sy = (y + 0.5) * scaleY - 0.5;
    const iy = Math.floor(sy);
    const wy = [-1, 0, 1, 2].map((d) => cubicWeight(sy - (iy + d)));

    for (let x = 0; x < dstW; x += 1) {
      const sx = (x + 0.5) * scaleX - 0.5;
      const ix = Math.floor(sx);
      const wx = [-1, 0, 1, 2].map((d) => cubicWeight(sx - (ix + d)));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let wSum = 0;

      for (let m = 0; m < 4; m += 1) {
        const py = Math.max(0, Math.min(srcH - 1, iy + m - 1));
        for (let n = 0; n < 4; n += 1) {
          const px = Math.max(0, Math.min(srcW - 1, ix + n - 1));
          const w = wx[n] * wy[m];
          const sIdx = (py * srcW + px) * 4;
          r += src[sIdx] * w;
          g += src[sIdx + 1] * w;
          b += src[sIdx + 2] * w;
          a += src[sIdx + 3] * w;
          wSum += w;
        }
      }

      const dIdx = (y * dstW + x) * 4;
      const inv = wSum !== 0 ? 1 / wSum : 1;
      dst[dIdx] = Math.max(0, Math.min(255, Math.round(r * inv)));
      dst[dIdx + 1] = Math.max(0, Math.min(255, Math.round(g * inv)));
      dst[dIdx + 2] = Math.max(0, Math.min(255, Math.round(b * inv)));
      dst[dIdx + 3] = Math.max(0, Math.min(255, Math.round(a * inv)));
    }
  }

  return dst;
}
