import type {
  ConvertFromJpgSettings,
  ConvertToJpgSettings,
  ToolOutputMime,
} from "@/types/studio";
import {
  createWorkCanvas,
  decodeSvgToImageElement,
  encodeCanvasToBlob,
  isSvgFile,
  resolveBlobFormat,
} from "@/lib/media-utils";
import { decodeSpecialFormatBlob } from "@/lib/decoders/format-decoders";
import { encodeGifBlob } from "@/lib/image-ops/gif";

async function drawRgbaToJpg(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  settings: ConvertToJpgSettings
): Promise<Blob> {
  const canvas = createWorkCanvas(width, height);
  const ctx = canvas.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const tempCanvas = createWorkCanvas(width, height);
  const tempCtx = tempCanvas.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!tempCtx) throw new Error("Canvas 2D context unavailable.");

  const imgData = new ImageData(new Uint8ClampedArray(rgba), width, height);
  tempCtx.putImageData(imgData, 0, 0);

  ctx.fillStyle = settings.matteColor || "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(tempCanvas, 0, 0);

  return encodeCanvasToBlob(canvas, "image/jpeg", settings.quality);
}

/**
 * Converts PNG, WebP, SVG, BMP, static GIF, HEIC/HEIF, TIFF, or PSD into a JPG blob.
 * Respects EXIF orientation via `createImageBitmap(..., { imageOrientation: "from-image" })`
 * and falls back to lazy HEIC/TIFF/PSD decoders when needed.
 */
export async function convertBlobToJpg(
  blob: Blob,
  name: string,
  settings: ConvertToJpgSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  // Handle SVG via main-thread HTMLImageElement (createImageBitmap fails on SVG blobs)
  if (isSvgFile({ type: blob.type, name })) {
    const svg = await decodeSvgToImageElement(blob);
    try {
      const canvas = createWorkCanvas(svg.width, svg.height);
      const ctx = canvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      ctx.fillStyle = settings.matteColor || "#ffffff";
      ctx.fillRect(0, 0, svg.width, svg.height);
      ctx.drawImage(svg.image, 0, 0, svg.width, svg.height);

      const jpgBlob = await encodeCanvasToBlob(
        canvas,
        "image/jpeg",
        settings.quality
      );
      return {
        blob: jpgBlob,
        width: svg.width,
        height: svg.height,
        format: "image/jpeg",
        metaLabel: `${Math.round(settings.quality * 100)}% JPG`,
      };
    } finally {
      svg.cleanup();
    }
  }

  // Try native browser decode first (handles PNG, WebP, BMP, static GIF, JPG, and Safari HEIC natively!)
  try {
    const bitmap = await createImageBitmap(blob, {
      imageOrientation: "from-image",
    });
    try {
      const w = bitmap.width;
      const h = bitmap.height;
      const canvas = createWorkCanvas(w, h);
      const ctx = canvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      ctx.fillStyle = settings.matteColor || "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0);

      const jpgBlob = await encodeCanvasToBlob(
        canvas,
        "image/jpeg",
        settings.quality
      );
      return {
        blob: jpgBlob,
        width: w,
        height: h,
        format: "image/jpeg",
        metaLabel: `${Math.round(settings.quality * 100)}% JPG`,
      };
    } finally {
      bitmap.close();
    }
  } catch {
    // Fall through to specialized lazy decoders (HEIC/HEIF via libheif-js, TIFF via utif2, PSD via ag-psd)
  }

  const special = await decodeSpecialFormatBlob(blob, name);
  if (!special) {
    throw new Error(
      `Unsupported or unreadable format: ${name}. Supported: PNG, WebP, SVG, GIF, BMP, HEIC/HEIF, TIFF, PSD.`
    );
  }

  const jpgBlob = await drawRgbaToJpg(
    special.data,
    special.width,
    special.height,
    settings
  );
  return {
    blob: jpgBlob,
    width: special.width,
    height: special.height,
    format: "image/jpeg",
    metaLabel: `${Math.round(settings.quality * 100)}% JPG`,
  };
}

/**
 * Converts JPG/PNG/WebP into PNG, WebP (respecting Safari fallback via `resolveBlobFormat`),
 * or a single-frame GIF.
 */
export async function convertBlobFromJpg(
  blob: Blob,
  settings: ConvertFromJpgSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const w = bitmap.width;
    const h = bitmap.height;
    const canvas = createWorkCanvas(w, h);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    ctx.drawImage(bitmap, 0, 0);

    if (settings.targetFormat === "image/gif") {
      const imageData = ctx.getImageData(0, 0, w, h);
      const gifBlob = encodeGifBlob({
        frames: [
          {
            rgba: imageData.data,
            width: w,
            height: h,
            delayMs: 100,
            hasTransparency: false,
          },
        ],
        width: w,
        height: h,
        loopCount: -1,
        colors: settings.gifColors,
      });
      return {
        blob: gifBlob,
        width: w,
        height: h,
        format: "image/gif",
        metaLabel: `GIF (${settings.gifColors} colors)`,
      };
    }

    const encoded = await encodeCanvasToBlob(
      canvas,
      settings.targetFormat,
      settings.quality
    );
    const actualFormat = resolveBlobFormat(encoded, settings.targetFormat);
    const label =
      actualFormat === "image/webp"
        ? `WebP (${Math.round(settings.quality * 100)}%)`
        : actualFormat === "image/png" && settings.targetFormat === "image/webp"
          ? "PNG (WebP fallback)"
          : "PNG";

    return {
      blob: encoded,
      width: w,
      height: h,
      format: actualFormat,
      metaLabel: label,
    };
  } finally {
    bitmap.close();
  }
}
