import type {
  CropAspectPreset,
  CropRect,
  OutputFormat,
  ToolOutputMime,
} from "@/types/studio";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveBlobFormat,
  resolveTargetRasterMime,
} from "@/lib/media-utils";
import {
  decodeGifBytes,
  encodeGifBlob,
  getGifMetadataFromBytes,
} from "@/lib/image-ops/gif";

export type CropHandle =
  | "move"
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w";

export const CROP_ASPECT_RATIOS: Record<CropAspectPreset, number | null> = {
  free: null,
  "1:1": 1,
  "4:5": 4 / 5,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "3:2": 3 / 2,
  "2:3": 2 / 3,
};

export function clampCropRect(
  rect: CropRect,
  natW: number,
  natH: number,
  minSize = 16
): CropRect {
  const maxW = Math.max(1, Math.round(natW));
  const maxH = Math.max(1, Math.round(natH));
  const safeMinW = Math.min(minSize, maxW);
  const safeMinH = Math.min(minSize, maxH);

  let width = Math.round(Number.isFinite(rect.width) ? rect.width : maxW);
  let height = Math.round(Number.isFinite(rect.height) ? rect.height : maxH);
  width = Math.max(safeMinW, Math.min(maxW, width));
  height = Math.max(safeMinH, Math.min(maxH, height));

  let x = Math.round(Number.isFinite(rect.x) ? rect.x : 0);
  let y = Math.round(Number.isFinite(rect.y) ? rect.y : 0);
  x = Math.max(0, Math.min(maxW - width, x));
  y = Math.max(0, Math.min(maxH - height, y));

  return { x, y, width, height };
}

export function computeCenteredAspectCrop(
  natW: number,
  natH: number,
  aspectRatio: number | null
): CropRect {
  const maxW = Math.max(1, Math.round(natW));
  const maxH = Math.max(1, Math.round(natH));
  if (!aspectRatio || aspectRatio <= 0) {
    return { x: 0, y: 0, width: maxW, height: maxH };
  }

  let width = maxW;
  let height = Math.round(width / aspectRatio);
  if (height > maxH) {
    height = maxH;
    width = Math.round(height * aspectRatio);
  }

  width = Math.max(1, Math.min(maxW, width));
  height = Math.max(1, Math.min(maxH, height));
  const x = Math.floor((maxW - width) / 2);
  const y = Math.floor((maxH - height) / 2);
  return { x, y, width, height };
}

export function naturalToDisplayRect(
  rect: CropRect,
  displayWidth: number,
  displayHeight: number,
  natW: number,
  natH: number
): CropRect {
  const sx = natW > 0 ? displayWidth / natW : 1;
  const sy = natH > 0 ? displayHeight / natH : 1;
  return {
    x: rect.x * sx,
    y: rect.y * sy,
    width: rect.width * sx,
    height: rect.height * sy,
  };
}

export function displayToNaturalRect(
  rect: CropRect,
  displayWidth: number,
  displayHeight: number,
  natW: number,
  natH: number
): CropRect {
  const sx = displayWidth > 0 ? natW / displayWidth : 1;
  const sy = displayHeight > 0 ? natH / displayHeight : 1;
  return clampCropRect(
    {
      x: rect.x * sx,
      y: rect.y * sy,
      width: rect.width * sx,
      height: rect.height * sy,
    },
    natW,
    natH,
    1
  );
}

/**
 * Computes the next natural-pixel crop rect while dragging a handle or moving
 * the crop box, strictly enforcing bounds and optional aspect-ratio lock.
 */
export function resizeCropWithAspect(
  start: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  natW: number,
  natH: number,
  aspectRatio: number | null,
  minSize = 16
): CropRect {
  if (handle === "move") {
    return clampCropRect(
      {
        x: start.x + dx,
        y: start.y + dy,
        width: start.width,
        height: start.height,
      },
      natW,
      natH,
      minSize
    );
  }

  let left = start.x;
  let right = start.x + start.width;
  let top = start.y;
  let bottom = start.y + start.height;

  const moveL = handle.includes("w");
  const moveR = handle.includes("e");
  const moveT = handle.includes("n");
  const moveB = handle.includes("s");

  if (moveL) left += dx;
  if (moveR) right += dx;
  if (moveT) top += dy;
  if (moveB) bottom += dy;

  left = Math.max(0, Math.min(natW, left));
  right = Math.max(0, Math.min(natW, right));
  top = Math.max(0, Math.min(natH, top));
  bottom = Math.max(0, Math.min(natH, bottom));

  const safeMin = Math.min(minSize, natW, natH);
  if (right - left < safeMin) {
    if (moveL) left = right - safeMin;
    else right = left + safeMin;
  }
  if (bottom - top < safeMin) {
    if (moveT) top = bottom - safeMin;
    else bottom = top + safeMin;
  }

  if (aspectRatio && aspectRatio > 0) {
    let w = right - left;
    let h = bottom - top;

    if ((moveL || moveR) && !(moveT || moveB)) {
      h = w / aspectRatio;
      const cy = (start.y + start.y + start.height) / 2;
      top = cy - h / 2;
      bottom = cy + h / 2;
    } else if ((moveT || moveB) && !(moveL || moveR)) {
      w = h * aspectRatio;
      const cx = (start.x + start.x + start.width) / 2;
      left = cx - w / 2;
      right = cx + w / 2;
    } else {
      // Corner drag: choose whichever axis expanded further relative to aspect ratio
      if (w / h > aspectRatio) {
        w = h * aspectRatio;
        if (moveL) left = right - w;
        else right = left + w;
      } else {
        h = w / aspectRatio;
        if (moveT) top = bottom - h;
        else bottom = top + h;
      }
    }

    // Clamp cleanly to bounds while preserving ratio
    if (left < 0) {
      left = 0;
      right = Math.min(natW, w);
      h = (right - left) / aspectRatio;
      if (moveT) top = bottom - h;
      else bottom = top + h;
    }
    if (right > natW) {
      right = natW;
      left = Math.max(0, right - w);
      h = (right - left) / aspectRatio;
      if (moveT) top = bottom - h;
      else bottom = top + h;
    }
    if (top < 0) {
      top = 0;
      bottom = Math.min(natH, h);
      w = (bottom - top) * aspectRatio;
      if (moveL) left = right - w;
      else right = left + w;
    }
    if (bottom > natH) {
      bottom = natH;
      top = Math.max(0, bottom - h);
      w = (bottom - top) * aspectRatio;
      if (moveL) left = right - w;
      else right = left + w;
    }
  }

  return clampCropRect(
    { x: left, y: top, width: right - left, height: bottom - top },
    natW,
    natH,
    1
  );
}

/**
 * Pure RGBA frame cropper (works in Workers and Node tests).
 */
export function cropRgbaFrame(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  rect: CropRect
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const safe = clampCropRect(rect, srcW, srcH, 1);
  const dst = new Uint8ClampedArray(safe.width * safe.height * 4);

  for (let y = 0; y < safe.height; y += 1) {
    const srcStart = ((safe.y + y) * srcW + safe.x) * 4;
    const srcEnd = srcStart + safe.width * 4;
    dst.set(src.subarray(srcStart, srcEnd), y * safe.width * 4);
  }

  return { rgba: dst, width: safe.width, height: safe.height };
}

export async function cropImageBlob(
  blob: Blob,
  name: string,
  rect: CropRect,
  outputFormat: OutputFormat | "original",
  quality = 0.92
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  const looksLikeGif =
    blob.type.toLowerCase() === "image/gif" || /\.gif$/i.test(name);
  if (looksLikeGif) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const meta = getGifMetadataFromBytes(bytes);
    if (
      meta &&
      (meta.numFrames > 1 ||
        (meta.numFrames === 1 && outputFormat === "original"))
    ) {
      const safe = clampCropRect(rect, meta.width, meta.height, 1);
      const decoded = decodeGifBytes(bytes);
      const croppedFrames = decoded.frames.map((frame) => {
        const c = cropRgbaFrame(frame.rgba, frame.width, frame.height, safe);
        return {
          rgba: c.rgba,
          width: c.width,
          height: c.height,
          delayMs: frame.delayMs,
          hasTransparency: frame.hasTransparency,
        };
      });
      const gifBlob = encodeGifBlob({
        frames: croppedFrames,
        width: safe.width,
        height: safe.height,
        loopCount: decoded.loopCount,
        colors: 256,
      });
      return {
        blob: gifBlob,
        width: safe.width,
        height: safe.height,
        format: "image/gif",
        metaLabel:
          decoded.frames.length > 1
            ? `${safe.width}×${safe.height} · ${decoded.frames.length}f GIF`
            : `${safe.width}×${safe.height} · GIF`,
      };
    }
  }

  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const safe = clampCropRect(rect, bitmap.width, bitmap.height, 1);
    const targetFormat = resolveTargetRasterMime(outputFormat, blob.type);
    const canvas = createWorkCanvas(safe.width, safe.height);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    if (targetFormat === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, safe.width, safe.height);
    }

    ctx.drawImage(
      bitmap,
      safe.x,
      safe.y,
      safe.width,
      safe.height,
      0,
      0,
      safe.width,
      safe.height
    );

    const encoded = await encodeCanvasToBlob(canvas, targetFormat, quality);
    const actualFormat = resolveBlobFormat(encoded, targetFormat);
    return {
      blob: encoded,
      width: safe.width,
      height: safe.height,
      format: actualFormat,
      metaLabel: `${safe.width}×${safe.height}`,
    };
  } finally {
    bitmap.close();
  }
}

export async function cropImageByAspect(
  blob: Blob,
  name: string,
  preset: Exclude<CropAspectPreset, "free">,
  outputFormat: OutputFormat | "original",
  quality = 0.92
) {
  const aspect = CROP_ASPECT_RATIOS[preset];
  const looksLikeGif =
    blob.type.toLowerCase() === "image/gif" || /\.gif$/i.test(name);
  if (looksLikeGif) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const meta = getGifMetadataFromBytes(bytes);
    if (meta) {
      const rect = computeCenteredAspectCrop(meta.width, meta.height, aspect);
      return cropImageBlob(blob, name, rect, outputFormat, quality);
    }
  }

  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  const natW = bitmap.width;
  const natH = bitmap.height;
  bitmap.close();
  const rect = computeCenteredAspectCrop(natW, natH, aspect);
  return cropImageBlob(blob, name, rect, outputFormat, quality);
}
