import type { DeblendTone, InpaintMode, MaskAction } from "@/types/studio";

export const MIGAN_MODEL_COMMIT = "1538c135034b8cfe7a8472f34d09c8a5a45b17a7";
export const MIGAN_MODEL_URL = `https://huggingface.co/andraniksargsyan/migan/resolve/${MIGAN_MODEL_COMMIT}/migan_pipeline_v2.onnx`;
export const MIGAN_MODEL_BYTES = 28_079_181;
export const MIGAN_MODEL_SHA256 =
  "6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b";
export const MIGAN_MAX_CROP_SIZE = 512;

export interface InpaintCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes a square-ish context crop around the masked region so MI-GAN sees
 * generous surrounding structure/textures (minimum 512 px when the image allows).
 */
export function computeInpaintCropRect(
  mask: Uint8Array,
  imgW: number,
  imgH: number
): InpaintCropRect | null {
  let minX = imgW;
  let minY = imgH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < imgH; y += 1) {
    const row = y * imgW;
    for (let x = 0; x < imgW; x += 1) {
      if (mask[row + x] === 1) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return null;

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const desiredSide = Math.max(
    512,
    Math.ceil(Math.max(boxW, boxH) * 2.4)
  );
  const sideW = Math.min(imgW, desiredSide);
  const sideH = Math.min(imgH, desiredSide);

  const x = Math.max(0, Math.min(imgW - sideW, Math.round(cx - sideW / 2)));
  const y = Math.max(0, Math.min(imgH - sideH, Math.round(cy - sideH / 2)));

  return { x, y, width: sideW, height: sideH };
}

/**
 * Converts a cropped RGBA + binary mask (1 = remove, 0 = keep) into the exact
 * tensors verified against `migan_pipeline_v2.onnx`:
 *   - `image`: uint8 [1, 3, H, W] (RGB, 0..255)
 *   - `mask`:  uint8 [1, 1, H, W] (0 = hole/remove, 255 = known/keep)
 */
export function rgbaCropToMiganTensors(
  cropRgba: Uint8ClampedArray,
  cropMask: Uint8Array,
  width: number,
  height: number
): { image: Uint8Array; mask: Uint8Array } {
  const plane = width * height;
  const image = new Uint8Array(3 * plane);
  const mask = new Uint8Array(plane);

  for (let i = 0; i < plane; i += 1) {
    const p = i * 4;
    image[i] = cropRgba[p];
    image[plane + i] = cropRgba[p + 1];
    image[plane * 2 + i] = cropRgba[p + 2];
    // Verified polarity: 0 = hole/remove, 255 = preserved/known
    mask[i] = cropMask[i] === 1 ? 0 : 255;
  }

  return { image, mask };
}

/**
 * Converts MI-GAN `result` tensor (`uint8 [1, 3, H, W]`) back to RGBA pixels.
 */
export function miganResultToRgba(
  resultData: Uint8Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const plane = width * height;
  const rgba = new Uint8ClampedArray(plane * 4);
  for (let i = 0; i < plane; i += 1) {
    const p = i * 4;
    rgba[p] = resultData[i];
    rgba[p + 1] = resultData[plane + i];
    rgba[p + 2] = resultData[plane * 2 + i];
    rgba[p + 3] = 255;
  }
  return rgba;
}

/**
 * Blends an inpainted crop back into the full natural-resolution RGBA image
 * strictly inside the mask (+ optional 2 px soft feather on the boundary) so
 * unmasked pixels remain bit-for-bit untouched.
 */
export function compositeInpaintedCrop(
  baseRgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  mask: Uint8Array,
  crop: InpaintCropRect,
  patchRgba: Uint8ClampedArray
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(baseRgba);

  for (let cy = 0; cy < crop.height; cy += 1) {
    const y = crop.y + cy;
    if (y < 0 || y >= imgH) continue;
    const imgRow = y * imgW;
    const patchRow = cy * crop.width;

    for (let cx = 0; cx < crop.width; cx += 1) {
      const x = crop.x + cx;
      if (x < 0 || x >= imgW) continue;
      const mIdx = imgRow + x;
      if (mask[mIdx] === 0) continue;

      // Soften 1 px rim slightly so boundaries never show a hard step
      let unmaskedNeighbors = 0;
      if (x > 0 && mask[mIdx - 1] === 0) unmaskedNeighbors += 1;
      if (x + 1 < imgW && mask[mIdx + 1] === 0) unmaskedNeighbors += 1;
      if (y > 0 && mask[mIdx - imgW] === 0) unmaskedNeighbors += 1;
      if (y + 1 < imgH && mask[mIdx + imgW] === 0) unmaskedNeighbors += 1;

      const alpha = unmaskedNeighbors > 0 ? 0.72 : 1;
      const inv = 1 - alpha;

      const d = mIdx * 4;
      const s = (patchRow + cx) * 4;
      out[d] = Math.round(patchRgba[s] * alpha + baseRgba[d] * inv);
      out[d + 1] = Math.round(patchRgba[s + 1] * alpha + baseRgba[d + 1] * inv);
      out[d + 2] = Math.round(patchRgba[s + 2] * alpha + baseRgba[d + 2] * inv);
      out[d + 3] = baseRgba[d + 3];
    }
  }

  return out;
}

export interface InpaintOptions {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  mask: Uint8Array; // 1 = masked (remove), 0 = known/preserved
  mode: InpaintMode;
  deblendTone?: DeblendTone;
  deblendOpacity?: number; // 0.1 .. 0.9
  onProgress?: (percent: number, stage: string) => void;
}

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return Math.round(v);
}

/**
 * Draws a thick line segment (capsule) onto a binary mask in natural coordinates.
 */
function paintSegment(
  mask: Uint8Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  value: 0 | 1
): void {
  const r = Math.max(1, radius);
  const r2 = r * r;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;

  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1) + r));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1) + r));

  for (let y = minY; y <= maxY; y += 1) {
    const rowOff = y * width;
    for (let x = minX; x <= maxX; x += 1) {
      let d2: number;
      if (len2 === 0) {
        const px = x - x0;
        const py = y - y0;
        d2 = px * px + py * py;
      } else {
        let t = ((x - x0) * dx + (y - y0) * dy) / len2;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const px = x - (x0 + t * dx);
        const py = y - (y0 + t * dy);
        d2 = px * px + py * py;
      }
      if (d2 <= r2) {
        mask[rowOff + x] = value;
      }
    }
  }
}

/**
 * Expands a binary mask outward by `radius` pixels using separable diamond/box passes.
 */
export function dilateMask(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number
): Uint8Array {
  const r = Math.max(0, Math.min(12, Math.round(radius)));
  if (r === 0) return mask.slice();

  let curr = mask.slice();
  const next = new Uint8Array(mask.length);

  for (let step = 0; step < r; step += 1) {
    next.set(curr);
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        if (curr[row + x] === 1) continue;
        const hit =
          (x > 0 && curr[row + x - 1] === 1) ||
          (x + 1 < width && curr[row + x + 1] === 1) ||
          (y > 0 && curr[row - width + x] === 1) ||
          (y + 1 < height && curr[row + width + x] === 1);
        if (hit) next[row + x] = 1;
      }
    }
    curr = next.slice();
  }

  return curr;
}

/**
 * Rasterizes serializable brush strokes and rectangle boxes into a natural-resolution mask.
 */
export function rasterizeMaskActions(
  width: number,
  height: number,
  actions: MaskAction[],
  expandPx = 0
): Uint8Array {
  const mask = new Uint8Array(width * height);

  for (const action of actions) {
    const val: 0 | 1 = action.erase ? 0 : 1;
    if (action.kind === "rect") {
      const x0 = Math.max(0, Math.floor(action.x));
      const y0 = Math.max(0, Math.floor(action.y));
      const x1 = Math.min(width - 1, Math.ceil(action.x + action.width));
      const y1 = Math.min(height - 1, Math.ceil(action.y + action.height));
      for (let y = y0; y <= y1; y += 1) {
        const row = y * width;
        for (let x = x0; x <= x1; x += 1) {
          mask[row + x] = val;
        }
      }
    } else if (action.points.length === 1) {
      const p = action.points[0];
      paintSegment(mask, width, height, p.x, p.y, p.x, p.y, action.radius, val);
    } else {
      for (let i = 1; i < action.points.length; i += 1) {
        const a = action.points[i - 1];
        const b = action.points[i];
        paintSegment(mask, width, height, a.x, a.y, b.x, b.y, action.radius, val);
      }
    }
  }

  return expandPx > 0 ? dilateMask(mask, width, height, expandPx) : mask;
}

export function countMaskedPixels(mask: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] === 1) count += 1;
  }
  return count;
}

function getMaskBounds(
  mask: Uint8Array,
  width: number,
  height: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      if (mask[row + x] === 1) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Inward boundary propagation (Telea-inspired inverse-distance weighted fill with
 * subtle local direction weighting). Preserves crisp edges across thin strokes & stamps.
 */
function runSmartInpaint(
  out: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8Array,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  onProgress?: (percent: number, stage: string) => void
): number[] {
  const known = new Uint8Array(width * height);
  const maskedIndices: number[] = [];

  for (let i = 0; i < mask.length; i += 1) {
    known[i] = mask[i] === 1 ? 0 : 1;
  }

  for (let y = bounds.minY; y <= bounds.maxY; y += 1) {
    const row = y * width;
    for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
      const idx = row + x;
      if (mask[idx] === 1) maskedIndices.push(idx);
    }
  }

  const total = maskedIndices.length;
  if (total === 0) return maskedIndices;

  const isBoundary = (idx: number): boolean => {
    const x = idx % width;
    const y = (idx - x) / width;
    return (
      (x > 0 && known[idx - 1] === 1) ||
      (x + 1 < width && known[idx + 1] === 1) ||
      (y > 0 && known[idx - width] === 1) ||
      (y + 1 < height && known[idx + width] === 1)
    );
  };

  let remaining = maskedIndices.slice();
  const filledThisPass: number[] = [];
  const sampleRadius = 4;
  let processed = 0;
  let pass = 0;

  while (remaining.length > 0 && pass < 2000) {
    pass += 1;
    filledThisPass.length = 0;
    const nextRemaining: number[] = [];

    for (let k = 0; k < remaining.length; k += 1) {
      const idx = remaining[k];
      if (!isBoundary(idx)) {
        nextRemaining.push(idx);
        continue;
      }

      const x = idx % width;
      const y = (idx - x) / width;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let sumW = 0;

      const yStart = Math.max(0, y - sampleRadius);
      const yEnd = Math.min(height - 1, y + sampleRadius);
      const xStart = Math.max(0, x - sampleRadius);
      const xEnd = Math.min(width - 1, x + sampleRadius);

      for (let ny = yStart; ny <= yEnd; ny += 1) {
        const dy = ny - y;
        const rowOff = ny * width;
        for (let nx = xStart; nx <= xEnd; nx += 1) {
          const nIdx = rowOff + nx;
          if (known[nIdx] === 0) continue;
          const dx = nx - x;
          const d2 = dx * dx + dy * dy;
          if (d2 === 0) continue;
          // Inverse-distance squared favors closest edge pixels cleanly
          const w = 1 / (d2 * Math.sqrt(d2));
          const p = nIdx * 4;
          sumR += out[p] * w;
          sumG += out[p + 1] * w;
          sumB += out[p + 2] * w;
          sumA += out[p + 3] * w;
          sumW += w;
        }
      }

      const p = idx * 4;
      if (sumW > 0) {
        out[p] = clampByte(sumR / sumW);
        out[p + 1] = clampByte(sumG / sumW);
        out[p + 2] = clampByte(sumB / sumW);
        out[p + 3] = clampByte(sumA / sumW);
      }
      filledThisPass.push(idx);
    }

    if (filledThisPass.length === 0) break;

    for (let k = 0; k < filledThisPass.length; k += 1) {
      known[filledThisPass[k]] = 1;
    }

    processed += filledThisPass.length;
    remaining = nextRemaining;
    if (onProgress && (pass % 3 === 0 || remaining.length === 0)) {
      const pct = 10 + Math.round((processed / total) * 65);
      onProgress(pct, `Inpainting region (${Math.round((processed / total) * 100)}%)`);
    }
  }

  return maskedIndices;
}

/**
 * Computes deterministic pseudo-random grain so healed regions blend naturally.
 */
function deterministicNoise(idx: number): number {
  let n = (idx ^ 0x45d9f3b) * 0x119de1f3;
  n = (n ^ (n >>> 16)) * 0x119de1f3;
  n = n ^ (n >>> 16);
  return ((n & 0xffff) / 0xffff) - 0.5;
}

/**
 * Seamless Heal: smart boundary initialization followed by harmonic Laplace smoothing
 * with clamped boundary conditions and subtle border-matched film grain.
 */
function runSeamlessHeal(
  out: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8Array,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  onProgress?: (percent: number, stage: string) => void
): void {
  const maskedIndices = runSmartInpaint(
    out,
    width,
    height,
    mask,
    bounds,
    (pct, stage) => onProgress?.(Math.round(pct * 0.65), stage)
  );
  if (maskedIndices.length === 0) return;

  // Estimate border grain standard deviation from clean 2-3 px ring outside the mask
  const lumSamples: number[] = [];
  const pad = 4;
  const x0 = Math.max(0, bounds.minX - pad);
  const y0 = Math.max(0, bounds.minY - pad);
  const x1 = Math.min(width - 1, bounds.maxX + pad);
  const y1 = Math.min(height - 1, bounds.maxY + pad);
  for (let y = y0; y <= y1; y += 1) {
    const row = y * width;
    for (let x = x0; x <= x1; x += 1) {
      const idx = row + x;
      if (mask[idx] === 1) continue;
      const touchesMask =
        (x > 0 && mask[idx - 1] === 1) ||
        (x + 1 < width && mask[idx + 1] === 1) ||
        (y > 0 && mask[idx - width] === 1) ||
        (y + 1 < height && mask[idx + width] === 1);
      if (touchesMask) {
        const p = idx * 4;
        lumSamples.push(0.299 * out[p] + 0.587 * out[p + 1] + 0.114 * out[p + 2]);
      }
    }
  }

  let borderMean = 0;
  let borderStd = 0;
  if (lumSamples.length > 4) {
    for (const l of lumSamples) borderMean += l;
    borderMean /= lumSamples.length;
    let variance = 0;
    for (const l of lumSamples) {
      const d = l - borderMean;
      variance += d * d;
    }
    borderStd = Math.min(8, Math.sqrt(variance / lumSamples.length) * 0.35);
  }

  const work = new Float32Array(out.length);
  for (let i = 0; i < out.length; i += 1) work[i] = out[i];

  const iterations = Math.min(40, Math.max(18, Math.round(Math.sqrt(maskedIndices.length) * 0.4)));
  for (let iter = 0; iter < iterations; iter += 1) {
    for (let k = 0; k < maskedIndices.length; k += 1) {
      const idx = maskedIndices[k];
      const x = idx % width;
      const y = (idx - x) / width;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let n = 0;

      if (x > 0) {
        const p = (idx - 1) * 4;
        sumR += work[p];
        sumG += work[p + 1];
        sumB += work[p + 2];
        sumA += work[p + 3];
        n += 1;
      }
      if (x + 1 < width) {
        const p = (idx + 1) * 4;
        sumR += work[p];
        sumG += work[p + 1];
        sumB += work[p + 2];
        sumA += work[p + 3];
        n += 1;
      }
      if (y > 0) {
        const p = (idx - width) * 4;
        sumR += work[p];
        sumG += work[p + 1];
        sumB += work[p + 2];
        sumA += work[p + 3];
        n += 1;
      }
      if (y + 1 < height) {
        const p = (idx + width) * 4;
        sumR += work[p];
        sumG += work[p + 1];
        sumB += work[p + 2];
        sumA += work[p + 3];
        n += 1;
      }

      if (n > 0) {
        const p = idx * 4;
        work[p] = sumR / n;
        work[p + 1] = sumG / n;
        work[p + 2] = sumB / n;
        work[p + 3] = sumA / n;
      }
    }

    if (onProgress && (iter % 5 === 0 || iter === iterations - 1)) {
      const pct = 55 + Math.round(((iter + 1) / iterations) * 38);
      onProgress(pct, "Blending seam gradients");
    }
  }

  for (let k = 0; k < maskedIndices.length; k += 1) {
    const idx = maskedIndices[k];
    const p = idx * 4;
    const grain = borderStd > 0.5 ? deterministicNoise(idx) * borderStd : 0;
    out[p] = clampByte(work[p] + grain);
    out[p + 1] = clampByte(work[p + 1] + grain);
    out[p + 2] = clampByte(work[p + 2] + grain);
    out[p + 3] = clampByte(work[p + 3]);
  }
}

/**
 * Inverse alpha compositing for semi-transparent light or dark watermark overlays:
 *   blended = (1 - alpha) * original + alpha * watermarkColor
 *   => original = (blended - alpha * watermarkColor) / (1 - alpha)
 */
function runDeblend(
  out: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8Array,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  tone: DeblendTone,
  opacity: number,
  onProgress?: (percent: number, stage: string) => void
): void {
  const alpha = Math.max(0.08, Math.min(0.92, opacity));
  const inv = 1 / (1 - alpha);

  let resolvedTone: "light" | "dark" = tone === "dark" ? "dark" : "light";
  if (tone === "auto") {
    let borderSum = 0;
    let borderCnt = 0;
    let innerSum = 0;
    let innerCnt = 0;

    const pad = 4;
    const x0 = Math.max(0, bounds.minX - pad);
    const y0 = Math.max(0, bounds.minY - pad);
    const x1 = Math.min(width - 1, bounds.maxX + pad);
    const y1 = Math.min(height - 1, bounds.maxY + pad);

    for (let y = y0; y <= y1; y += 1) {
      const row = y * width;
      for (let x = x0; x <= x1; x += 1) {
        const idx = row + x;
        const p = idx * 4;
        const lum = 0.299 * out[p] + 0.587 * out[p + 1] + 0.114 * out[p + 2];
        if (mask[idx] === 1) {
          innerSum += lum;
          innerCnt += 1;
        } else {
          borderSum += lum;
          borderCnt += 1;
        }
      }
    }

    const borderAvg = borderCnt > 0 ? borderSum / borderCnt : 128;
    const innerAvg = innerCnt > 0 ? innerSum / innerCnt : 128;
    resolvedTone = innerAvg >= borderAvg ? "light" : "dark";
  }

  onProgress?.(40, `De-blending ${resolvedTone} overlay`);
  const wmColor = resolvedTone === "light" ? 255 : 0;

  for (let y = bounds.minY; y <= bounds.maxY; y += 1) {
    const row = y * width;
    for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
      const idx = row + x;
      if (mask[idx] === 0) continue;
      const p = idx * 4;
      out[p] = clampByte((out[p] - alpha * wmColor) * inv);
      out[p + 1] = clampByte((out[p + 1] - alpha * wmColor) * inv);
      out[p + 2] = clampByte((out[p + 2] - alpha * wmColor) * inv);
    }
  }

  onProgress?.(92, "Finalizing output");
}

/**
 * Pure RGBA watermark/object removal entrypoint (Worker & Node safe).
 */
export function inpaintRgba(options: InpaintOptions): Uint8ClampedArray {
  const { rgba, width, height, mask, mode, onProgress } = options;
  const out = new Uint8ClampedArray(rgba);
  const bounds = getMaskBounds(mask, width, height);
  if (!bounds) return out;

  onProgress?.(8, "Analyzing mask boundary");

  if (mode === "deblend") {
    runDeblend(
      out,
      width,
      height,
      mask,
      bounds,
      options.deblendTone ?? "auto",
      options.deblendOpacity ?? 0.4,
      onProgress
    );
  } else if (mode === "heal") {
    runSeamlessHeal(out, width, height, mask, bounds, onProgress);
  } else {
    runSmartInpaint(out, width, height, mask, bounds, onProgress);
  }

  onProgress?.(100, "Done");
  return out;
}
