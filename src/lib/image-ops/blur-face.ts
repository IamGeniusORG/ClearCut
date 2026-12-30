import type { RedactionBox, RedactionStyle } from "@/types/studio";

export const YUNET_MODEL_COMMIT = "3cc26e7f1014a5ee5d74a42acee58bafc9d0a310";
export const YUNET_MODEL_URL = `https://huggingface.co/opencv/face_detection_yunet/resolve/${YUNET_MODEL_COMMIT}/face_detection_yunet_2023mar.onnx`;
export const YUNET_MODEL_BYTES = 232_589;
export const YUNET_MODEL_SHA256 =
  "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4";

export const YUNET_INPUT_SIZE = 640;

export interface DetectedFaceRaw {
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
}

export interface YuNetHeadOutputs {
  cls_8: Float32Array;
  cls_16: Float32Array;
  cls_32: Float32Array;
  obj_8: Float32Array;
  obj_16: Float32Array;
  obj_32: Float32Array;
  bbox_8: Float32Array;
  bbox_16: Float32Array;
  bbox_32: Float32Array;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Converts a 640x640 RGBA buffer (already letterboxed bottom-right at 0,0) into
 * the exact tensor layout expected by OpenCV Zoo `face_detection_yunet_2023mar.onnx`:
 * `[1, 3, 640, 640]`, float32, BGR channel order, unnormalized `[0, 255]`.
 */
export function rgba640ToYuNetBgrTensor(
  rgba: Uint8ClampedArray,
  size = YUNET_INPUT_SIZE
): Float32Array {
  const plane = size * size;
  const tensor = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i += 1) {
    const s = i * 4;
    // BGR order, unnormalized [0, 255]
    tensor[i] = rgba[s + 2]; // B
    tensor[plane + i] = rgba[s + 1]; // G
    tensor[plane * 2 + i] = rgba[s]; // R
  }
  return tensor;
}

function computeIoU(a: DetectedFaceRaw, b: DetectedFaceRaw): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const interArea = interW * interH;
  const union = a.width * a.height + b.width * b.height - interArea;
  return union > 0 ? interArea / union : 0;
}

export function nonMaxSuppression(
  boxes: DetectedFaceRaw[],
  iouThreshold = 0.35
): DetectedFaceRaw[] {
  const sorted = [...boxes].sort((a, b) => b.score - a.score);
  const kept: DetectedFaceRaw[] = [];
  for (const candidate of sorted) {
    const overlaps = kept.some(
      (k) => computeIoU(k, candidate) > iouThreshold
    );
    if (!overlaps) kept.push(candidate);
  }
  return kept;
}

/**
 * Decodes YuNet's 3-stride output heads (`cls_{s}`, `obj_{s}`, `bbox_{s}`)
 * and maps surviving detections back to natural image pixel coordinates.
 */
export function decodeYuNetOutputs(
  heads: YuNetHeadOutputs,
  natW: number,
  natH: number,
  letterboxScale: number,
  scoreThreshold = 0.35,
  iouThreshold = 0.35
): DetectedFaceRaw[] {
  const strides = [8, 16, 32] as const;
  const candidates: DetectedFaceRaw[] = [];

  for (const stride of strides) {
    const cols = YUNET_INPUT_SIZE / stride;
    const rows = YUNET_INPUT_SIZE / stride;
    const cls = heads[`cls_${stride}`];
    const obj = heads[`obj_${stride}`];
    const bbox = heads[`bbox_${stride}`];

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const score = Math.sqrt(clamp01(cls[idx]) * clamp01(obj[idx]));
        if (score < scoreThreshold) continue;

        const bIdx = idx * 4;
        const cx = (c + bbox[bIdx]) * stride;
        const cy = (r + bbox[bIdx + 1]) * stride;
        const w = Math.exp(Math.min(10, bbox[bIdx + 2])) * stride;
        const h = Math.exp(Math.min(10, bbox[bIdx + 3])) * stride;

        const natX = (cx - w / 2) / letterboxScale;
        const natY = (cy - h / 2) / letterboxScale;
        const natBoxW = w / letterboxScale;
        const natBoxH = h / letterboxScale;

        const x1 = Math.max(0, Math.min(natW, natX));
        const y1 = Math.max(0, Math.min(natH, natY));
        const x2 = Math.max(0, Math.min(natW, natX + natBoxW));
        const y2 = Math.max(0, Math.min(natH, natY + natBoxH));

        if (x2 - x1 >= 4 && y2 - y1 >= 4) {
          candidates.push({
            x: x1,
            y: y1,
            width: x2 - x1,
            height: y2 - y1,
            score,
          });
        }
      }
    }
  }

  return nonMaxSuppression(candidates, iouThreshold);
}

export function expandAndClampBox(
  box: { x: number; y: number; width: number; height: number },
  paddingPct: number,
  natW: number,
  natH: number
): { x: number; y: number; width: number; height: number } {
  const padX = (box.width * Math.max(0, paddingPct)) / 100;
  const padY = (box.height * Math.max(0, paddingPct)) / 100;

  const x1 = Math.max(0, Math.round(box.x - padX));
  const y1 = Math.max(0, Math.round(box.y - padY));
  const x2 = Math.min(natW, Math.round(box.x + box.width + padX));
  const y2 = Math.min(natH, Math.round(box.y + box.height + padY));

  return {
    x: x1,
    y: y1,
    width: Math.max(1, x2 - x1),
    height: Math.max(1, y2 - y1),
  };
}

export function naturalToDisplayBox(
  box: { x: number; y: number; width: number; height: number },
  displayW: number,
  displayH: number,
  natW: number,
  natH: number
) {
  const sx = natW > 0 ? displayW / natW : 1;
  const sy = natH > 0 ? displayH / natH : 1;
  return {
    x: box.x * sx,
    y: box.y * sy,
    width: box.width * sx,
    height: box.height * sy,
  };
}

export function displayToNaturalBox(
  box: { x: number; y: number; width: number; height: number },
  displayW: number,
  displayH: number,
  natW: number,
  natH: number
) {
  const sx = displayW > 0 ? natW / displayW : 1;
  const sy = displayH > 0 ? natH / displayH : 1;
  return expandAndClampBox(
    {
      x: box.x * sx,
      y: box.y * sy,
      width: box.width * sx,
      height: box.height * sy,
    },
    0,
    natW,
    natH
  );
}

/**
 * Pure RGBA buffer redaction helper (blackout, pixelate/mosaic, box-blur approximation).
 * Works identically inside Web Workers, Canvas previews, and Node smoke tests.
 */
export function applyRedactionToRgba(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  region: { x: number; y: number; width: number; height: number },
  style: RedactionStyle,
  intensity = 50 // 10..100
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const safe = expandAndClampBox(region, 0, imgW, imgH);
  const xEnd = safe.x + safe.width;
  const yEnd = safe.y + safe.height;

  if (style === "blackout") {
    for (let y = safe.y; y < yEnd; y += 1) {
      for (let x = safe.x; x < xEnd; x += 1) {
        const idx = (y * imgW + x) * 4;
        out[idx] = 0;
        out[idx + 1] = 0;
        out[idx + 2] = 0;
        out[idx + 3] = 255;
      }
    }
    return out;
  }

  if (style === "pixelate") {
    const block = Math.max(
      4,
      Math.round((intensity / 100) * Math.max(8, Math.min(safe.width, safe.height) * 0.25))
    );
    for (let by = safe.y; by < yEnd; by += block) {
      const bh = Math.min(block, yEnd - by);
      for (let bx = safe.x; bx < xEnd; bx += block) {
        const bw = Math.min(block, xEnd - bx);
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let count = 0;
        for (let y = by; y < by + bh; y += 1) {
          for (let x = bx; x < bx + bw; x += 1) {
            const idx = (y * imgW + x) * 4;
            r += rgba[idx];
            g += rgba[idx + 1];
            b += rgba[idx + 2];
            a += rgba[idx + 3];
            count += 1;
          }
        }
        const ar = Math.round(r / count);
        const ag = Math.round(g / count);
        const ab = Math.round(b / count);
        const aa = Math.round(a / count);
        for (let y = by; y < by + bh; y += 1) {
          for (let x = bx; x < bx + bw; x += 1) {
            const idx = (y * imgW + x) * 4;
            out[idx] = ar;
            out[idx + 1] = ag;
            out[idx + 2] = ab;
            out[idx + 3] = aa;
          }
        }
      }
    }
    return out;
  }

  // Fast separable 2-pass box blur inside region (Gaussian approximation)
  const radius = Math.max(2, Math.round((intensity / 100) * 18));
  const temp = new Uint8ClampedArray(out);

  for (let y = safe.y; y < yEnd; y += 1) {
    for (let x = safe.x; x < xEnd; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      const sx0 = Math.max(safe.x, x - radius);
      const sx1 = Math.min(xEnd - 1, x + radius);
      for (let kx = sx0; kx <= sx1; kx += 1) {
        const idx = (y * imgW + kx) * 4;
        r += rgba[idx];
        g += rgba[idx + 1];
        b += rgba[idx + 2];
        a += rgba[idx + 3];
        count += 1;
      }
      const dIdx = (y * imgW + x) * 4;
      temp[dIdx] = Math.round(r / count);
      temp[dIdx + 1] = Math.round(g / count);
      temp[dIdx + 2] = Math.round(b / count);
      temp[dIdx + 3] = Math.round(a / count);
    }
  }

  for (let y = safe.y; y < yEnd; y += 1) {
    const sy0 = Math.max(safe.y, y - radius);
    const sy1 = Math.min(yEnd - 1, y + radius);
    for (let x = safe.x; x < xEnd; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let ky = sy0; ky <= sy1; ky += 1) {
        const idx = (ky * imgW + x) * 4;
        r += temp[idx];
        g += temp[idx + 1];
        b += temp[idx + 2];
        a += temp[idx + 3];
        count += 1;
      }
      const dIdx = (y * imgW + x) * 4;
      out[dIdx] = Math.round(r / count);
      out[dIdx + 1] = Math.round(g / count);
      out[dIdx + 2] = Math.round(b / count);
      out[dIdx + 3] = Math.round(a / count);
    }
  }

  return out;
}

/**
 * Renders full natural-resolution redactions onto an HTMLCanvasElement.
 */
export function renderRedactedToCanvas(
  canvas: HTMLCanvasElement,
  img: CanvasImageSource,
  natW: number,
  natH: number,
  boxes: RedactionBox[],
  style: RedactionStyle,
  intensity: number,
  paddingPct: number
): void {
  canvas.width = natW;
  canvas.height = natH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.drawImage(img, 0, 0, natW, natH);

  const activeBoxes = boxes.filter((b) => b.enabled);
  if (activeBoxes.length === 0) return;

  if (style === "blur") {
    const blurPx = Math.min(
      32,
      Math.max(
        4,
        Math.round((intensity / 100) * Math.max(24, Math.min(natW, natH) * 0.04))
      )
    );
    for (const box of activeBoxes) {
      const r = expandAndClampBox(
        box,
        box.source === "auto" ? paddingPct : 0,
        natW,
        natH
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.width, r.height);
      ctx.clip();
      ctx.filter = `blur(${blurPx}px)`;
      ctx.drawImage(img, 0, 0, natW, natH);
      ctx.restore();
    }
    return;
  }

  const imageData = ctx.getImageData(0, 0, natW, natH);
  let buf: Uint8ClampedArray = imageData.data;
  for (const box of activeBoxes) {
    const r = expandAndClampBox(
      box,
      box.source === "auto" ? paddingPct : 0,
      natW,
      natH
    );
    buf = applyRedactionToRgba(buf, natW, natH, r, style, intensity);
  }
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buf), natW, natH), 0, 0);
}
