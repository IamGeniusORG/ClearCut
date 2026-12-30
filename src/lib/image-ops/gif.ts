import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { GifReader } from "omggif";
import type { RotateAction } from "@/types/studio";

export const MAX_GIF_FRAMES = 200;
export const MAX_GIF_SIDE = 2048;
export const MAX_GIF_PIXELS = 4_194_304; // ~2048x2048 logical screen

export interface CompositedGifFrame {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  delayMs: number;
  hasTransparency: boolean;
}

export interface DecodedGif {
  width: number;
  height: number;
  loopCount: number; // 0 = infinite, >0 = repeat count, -1 = play once
  frames: CompositedGifFrame[];
}

export interface GifMetadata {
  width: number;
  height: number;
  numFrames: number;
  loopCount: number;
}

export function normalizeGifDelayMs(rawDelayCentiseconds: number): number {
  // GIF89a stores delays in 1/100s (centiseconds). Standard browsers treat 0-1 cs as 100 ms.
  if (!Number.isFinite(rawDelayCentiseconds) || rawDelayCentiseconds <= 1) {
    return 100;
  }
  return Math.max(20, Math.round(rawDelayCentiseconds * 10));
}

export function hasGifHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 6) return false;
  return (
    bytes[0] === 0x47 && // G
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x38 && // 8
    (bytes[4] === 0x37 || bytes[4] === 0x39) && // 7 or 9
    bytes[5] === 0x61 // a
  );
}

export function getGifMetadataFromBytes(bytes: Uint8Array): GifMetadata | null {
  if (!hasGifHeader(bytes)) return null;
  try {
    const reader = new GifReader(bytes);
    const loopRaw = reader.loopCount();
    return {
      width: reader.width,
      height: reader.height,
      numFrames: reader.numFrames(),
      loopCount: loopRaw === null || loopRaw === undefined ? -1 : loopRaw,
    };
  } catch {
    return null;
  }
}

export async function isAnimatedGifBlob(blob: Blob): Promise<boolean> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  const meta = getGifMetadataFromBytes(buffer);
  return meta !== null && meta.numFrames > 1;
}

function bufferHasTransparency(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 128) return true;
  }
  return false;
}

/**
 * Decodes and fully composites every GIF89a frame onto the logical screen canvas,
 * respecting sub-frame bounds (x, y, width, height) and disposal modes (0/1/2/3).
 */
export function decodeGifBytes(bytes: Uint8Array): DecodedGif {
  if (!hasGifHeader(bytes)) {
    throw new Error("Invalid GIF file header.");
  }

  const reader = new GifReader(bytes);
  const width = reader.width;
  const height = reader.height;
  const numFrames = reader.numFrames();

  if (width <= 0 || height <= 0 || numFrames <= 0) {
    throw new Error("GIF contains no decodable frames.");
  }
  if (width > MAX_GIF_SIDE || height > MAX_GIF_SIDE || width * height > MAX_GIF_PIXELS) {
    throw new Error(
      `GIF logical canvas (${width}×${height}) exceeds browser safety limit (${MAX_GIF_SIDE}px max).`
    );
  }
  if (numFrames > MAX_GIF_FRAMES) {
    throw new Error(
      `GIF has ${numFrames} frames, which exceeds the ${MAX_GIF_FRAMES}-frame browser safety limit.`
    );
  }

  const loopRaw = reader.loopCount();
  const loopCount =
    loopRaw === null || loopRaw === undefined
      ? numFrames > 1
        ? 0
        : -1
      : loopRaw;

  const canvasRgba = new Uint8ClampedArray(width * height * 4);
  const prevRgba = new Uint8ClampedArray(width * height * 4);
  const frameScratch = new Uint8ClampedArray(width * height * 4);
  const frames: CompositedGifFrame[] = [];

  for (let i = 0; i < numFrames; i += 1) {
    const info = reader.frameInfo(i);

    if (info.disposal === 3) {
      prevRgba.set(canvasRgba);
    }

    frameScratch.fill(0);
    reader.decodeAndBlitFrameRGBA(i, frameScratch);

    // Composite only inside the sub-frame bounding box
    const minX = Math.max(0, info.x);
    const minY = Math.max(0, info.y);
    const maxX = Math.min(width, info.x + info.width);
    const maxY = Math.min(height, info.y + info.height);

    for (let y = minY; y < maxY; y += 1) {
      let idx = (y * width + minX) * 4;
      for (let x = minX; x < maxX; x += 1, idx += 4) {
        const srcA = frameScratch[idx + 3];
        if (srcA === 255) {
          canvasRgba[idx] = frameScratch[idx];
          canvasRgba[idx + 1] = frameScratch[idx + 1];
          canvasRgba[idx + 2] = frameScratch[idx + 2];
          canvasRgba[idx + 3] = 255;
        } else if (srcA > 0) {
          const sa = srcA / 255;
          const da = canvasRgba[idx + 3] / 255;
          const outA = sa + da * (1 - sa);
          if (outA > 0) {
            canvasRgba[idx] = Math.round(
              (frameScratch[idx] * sa + canvasRgba[idx] * da * (1 - sa)) / outA
            );
            canvasRgba[idx + 1] = Math.round(
              (frameScratch[idx + 1] * sa + canvasRgba[idx + 1] * da * (1 - sa)) /
                outA
            );
            canvasRgba[idx + 2] = Math.round(
              (frameScratch[idx + 2] * sa + canvasRgba[idx + 2] * da * (1 - sa)) /
                outA
            );
            canvasRgba[idx + 3] = Math.round(outA * 255);
          }
        }
      }
    }

    const snapshot = new Uint8ClampedArray(canvasRgba);
    frames.push({
      rgba: snapshot,
      width,
      height,
      delayMs: normalizeGifDelayMs(info.delay),
      hasTransparency: bufferHasTransparency(snapshot),
    });

    // Apply disposal method for the next frame
    if (info.disposal === 2) {
      for (let y = minY; y < maxY; y += 1) {
        let idx = (y * width + minX) * 4;
        for (let x = minX; x < maxX; x += 1, idx += 4) {
          canvasRgba[idx] = 0;
          canvasRgba[idx + 1] = 0;
          canvasRgba[idx + 2] = 0;
          canvasRgba[idx + 3] = 0;
        }
      }
    } else if (info.disposal === 3) {
      canvasRgba.set(prevRgba);
    }
  }

  return { width, height, loopCount, frames };
}

/**
 * Pure RGBA rotation/flip (zero DOM/Canvas dependency — works in Workers and Node tests).
 */
export function rotateRgbaFrame(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  action: RotateAction
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const outW = action === "cw90" || action === "ccw90" ? srcH : srcW;
  const outH = action === "cw90" || action === "ccw90" ? srcW : srcH;
  const dst = new Uint8ClampedArray(outW * outH * 4);

  for (let y = 0; y < srcH; y += 1) {
    for (let x = 0; x < srcW; x += 1) {
      let dx = x;
      let dy = y;
      switch (action) {
        case "cw90":
          dx = srcH - 1 - y;
          dy = x;
          break;
        case "ccw90":
          dx = y;
          dy = srcW - 1 - x;
          break;
        case "180":
          dx = srcW - 1 - x;
          dy = srcH - 1 - y;
          break;
        case "flip-h":
          dx = srcW - 1 - x;
          dy = y;
          break;
        case "flip-v":
          dx = x;
          dy = srcH - 1 - y;
          break;
      }

      const sIdx = (y * srcW + x) * 4;
      const dIdx = (dy * outW + dx) * 4;
      dst[dIdx] = src[sIdx];
      dst[dIdx + 1] = src[sIdx + 1];
      dst[dIdx + 2] = src[sIdx + 2];
      dst[dIdx + 3] = src[sIdx + 3];
    }
  }

  return { rgba: dst, width: outW, height: outH };
}

/**
 * Pure bilinear RGBA resizer (zero DOM/Canvas dependency — works in Workers and Node tests).
 */
export function resizeRgbaFrame(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  if (srcW === dstW && srcH === dstH) {
    return new Uint8ClampedArray(src);
  }
  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;

  for (let y = 0; y < dstH; y += 1) {
    const sy = Math.min(srcH - 1, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = sy - y0;

    for (let x = 0; x < dstW; x += 1) {
      const sx = Math.min(srcW - 1, Math.max(0, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = sx - x0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const dIdx = (y * dstW + x) * 4;
      for (let c = 0; c < 4; c += 1) {
        dst[dIdx + c] = Math.round(
          src[i00 + c] * w00 +
            src[i10 + c] * w10 +
            src[i01 + c] * w01 +
            src[i11 + c] * w11
        );
      }
    }
  }

  return dst;
}

export interface EncodeGifOptions {
  frames: CompositedGifFrame[];
  width: number;
  height: number;
  loopCount: number; // 0 = infinite, -1 = once, >0 = repeat count
  colors?: number; // 16..256
  onProgress?: (percent: number) => void;
}

/**
 * Encodes full composited RGBA frames into a GIF89a byte array using `gifenc`.
 * Transparent frames use `rgba4444` + `oneBitAlpha` + `dispose: 2` to prevent
 * ghosting or black halos.
 */
export function encodeGifBytes(options: EncodeGifOptions): Uint8Array {
  const { frames, width, height, loopCount } = options;
  const maxColors = Math.max(16, Math.min(256, Math.round(options.colors ?? 256)));
  const gif = GIFEncoder();

  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const hasAlpha = frame.hasTransparency;

    if (hasAlpha) {
      const palette = quantize(frame.rgba, maxColors, {
        format: "rgba4444",
        oneBitAlpha: true,
      });
      const index = applyPalette(frame.rgba, palette, "rgba4444");
      const transparentIndex = palette.findIndex(
        (color) => color.length === 4 && color[3] === 0
      );

      gif.writeFrame(index, width, height, {
        palette,
        delay: Math.max(20, Math.round(frame.delayMs)),
        repeat: i === 0 ? loopCount : undefined,
        transparent: transparentIndex >= 0,
        transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
        // Force background clear before next frame so transparent regions never ghost
        dispose: 2,
      });
    } else {
      const palette = quantize(frame.rgba, maxColors, {
        format: "rgb565",
      });
      const index = applyPalette(frame.rgba, palette, "rgb565");

      gif.writeFrame(index, width, height, {
        palette,
        delay: Math.max(20, Math.round(frame.delayMs)),
        repeat: i === 0 ? loopCount : undefined,
        transparent: false,
        dispose: 1,
      });
    }

    options.onProgress?.(Math.round(((i + 1) / frames.length) * 100));
  }

  gif.finish();
  return gif.bytes();
}

export function encodeGifBlob(options: EncodeGifOptions): Blob {
  const bytes = encodeGifBytes(options);
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: "image/gif",
  });
}

/**
 * Downsamples frames by `step` (e.g. 2 keeps every other frame) while summing
 * dropped delays onto the preceding kept frame so overall animation duration stays natural.
 */
export function thinGifFrames(
  frames: CompositedGifFrame[],
  step: number
): CompositedGifFrame[] {
  const safeStep = Math.max(1, Math.round(step));
  if (safeStep <= 1 || frames.length <= 2) return frames;

  const thinned: CompositedGifFrame[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    if (i % safeStep === 0) {
      thinned.push({ ...frames[i] });
    } else if (thinned.length > 0) {
      thinned[thinned.length - 1].delayMs += frames[i].delayMs;
    }
  }
  return thinned;
}
