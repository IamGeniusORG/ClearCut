import type { OutputFormat, ToolOutputMime } from "@/types/studio";

export function resolveBlobFormat(
  blob: Blob,
  fallback: OutputFormat
): OutputFormat {
  if (
    blob.type === "image/png" ||
    blob.type === "image/webp" ||
    blob.type === "image/jpeg"
  ) {
    return blob.type;
  }
  return fallback;
}

export function resolveToolOutputMime(
  blob: Blob,
  fallback: ToolOutputMime
): ToolOutputMime {
  if (
    blob.type === "image/png" ||
    blob.type === "image/webp" ||
    blob.type === "image/jpeg" ||
    blob.type === "image/svg+xml"
  ) {
    return blob.type;
  }
  return fallback;
}

export function getExtensionForMime(format: ToolOutputMime): string {
  switch (format) {
    case "image/webp":
      return "webp";
    case "image/jpeg":
      return "jpg";
    case "image/svg+xml":
      return "svg";
    case "image/png":
    default:
      return "png";
  }
}

export function resolveTargetRasterMime(
  requested: OutputFormat | "original",
  inputMime: string,
  hasTransparencyFallback: OutputFormat = "image/png"
): OutputFormat {
  if (requested !== "original") return requested;
  const lower = inputMime.toLowerCase();
  if (lower === "image/jpeg" || lower === "image/jpg") return "image/jpeg";
  if (lower === "image/webp") return "image/webp";
  if (lower === "image/png") return "image/png";
  return hasTransparencyFallback;
}

export function isSvgFile(file: Blob & { name?: string }): boolean {
  if (file.type.toLowerCase() === "image/svg+xml") return true;
  if (file.name && /\.svg$/i.test(file.name)) return true;
  return false;
}

export function isSupportedRasterFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime.startsWith("image/") && mime !== "image/svg+xml") return true;
  return /\.(jpe?g|png|webp|heic|heif|avif|bmp|gif)$/i.test(file.name);
}

export function isSupportedImageOrSvgFile(file: File, allowSvg: boolean): boolean {
  if (allowSvg && isSvgFile(file)) return true;
  return isSupportedRasterFile(file);
}

export function getImageDimensions(
  file: Blob
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image dimensions."));
    };
    img.src = objectUrl;
  });
}

function parseNumericAttr(tag: string, name: string): number | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*["']([\\d.]+)(?:px)?["']`, "i");
  const match = tag.match(re);
  if (!match) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseViewBox(
  tag: string
): { minX: number; minY: number; width: number; height: number } | null {
  const match = tag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (!match) return null;
  const parts = match[1]
    .trim()
    .split(/[\s,]+/)
    .map((p) => Number.parseFloat(p));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isFinite(n)) ||
    parts[2] <= 0 ||
    parts[3] <= 0
  ) {
    return null;
  }
  return { minX: parts[0], minY: parts[1], width: parts[2], height: parts[3] };
}

/**
 * Worker-safe SVG dimension parser (does not depend on DOMParser).
 */
export function parseSvgDimensions(svgText: string): {
  width: number;
  height: number;
} {
  const tagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (!tagMatch) return { width: 512, height: 512 };
  const svgTag = tagMatch[0];
  const widthAttr = parseNumericAttr(svgTag, "width");
  const heightAttr = parseNumericAttr(svgTag, "height");
  const viewBox = parseViewBox(svgTag);

  if (widthAttr && heightAttr) {
    return { width: Math.round(widthAttr), height: Math.round(heightAttr) };
  }
  if (viewBox) {
    if (widthAttr) {
      return {
        width: Math.round(widthAttr),
        height: Math.round((widthAttr / viewBox.width) * viewBox.height),
      };
    }
    if (heightAttr) {
      return {
        width: Math.round((heightAttr / viewBox.height) * viewBox.width),
        height: Math.round(heightAttr),
      };
    }
    return {
      width: Math.round(viewBox.width),
      height: Math.round(viewBox.height),
    };
  }
  return { width: 512, height: 512 };
}

/**
 * Worker-safe SVG resizer that updates width/height while strictly preserving viewBox.
 * If the input SVG lacked a viewBox, one is synthesized from its original dimensions.
 */
export function scaleSvgMarkup(
  svgText: string,
  targetWidth: number,
  targetHeight: number
): string {
  return svgText.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    const fullTag = `<svg${attrs}>`;
    const origDims = parseSvgDimensions(svgText);
    const hasViewBox = /\bviewBox\s*=/i.test(fullTag);

    let nextAttrs = attrs
      .replace(/\s+\bwidth\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+\bheight\s*=\s*["'][^"']*["']/gi, "");

    if (!hasViewBox) {
      nextAttrs += ` viewBox="0 0 ${origDims.width} ${origDims.height}"`;
    }

    nextAttrs += ` width="${Math.max(1, Math.round(targetWidth))}" height="${Math.max(1, Math.round(targetHeight))}"`;
    return `<svg${nextAttrs}>`;
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatPercentDelta(originalBytes: number, nextBytes: number): string {
  if (originalBytes <= 0) return "0%";
  const diff = originalBytes - nextBytes;
  const pct = Math.round((Math.abs(diff) / originalBytes) * 100);
  if (diff > 0) return `-${pct}%`;
  if (diff < 0) return `+${pct}%`;
  return "0%";
}

export function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function blobToFile(blob: Blob, name: string): File {
  return new File([blob], name, {
    type: blob.type || "image/png",
    lastModified: Date.now(),
  });
}

export async function encodeCanvasToBlob(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  format: OutputFormat,
  quality = 0.92
): Promise<Blob> {
  if (
    typeof OffscreenCanvas !== "undefined" &&
    canvas instanceof OffscreenCanvas
  ) {
    return canvas.convertToBlob({ type: format, quality });
  }
  const htmlCanvas = canvas as HTMLCanvasElement;
  return new Promise<Blob>((resolve, reject) => {
    htmlCanvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Failed to encode image."));
      },
      format,
      quality
    );
  });
}

export function createWorkCanvas(
  width: number,
  height: number
): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
