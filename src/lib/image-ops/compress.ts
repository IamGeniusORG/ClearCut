import type { CompressSettings, ToolOutputMime } from "@/types/studio";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  formatPercentDelta,
  isSvgFile,
  parseSvgDimensions,
  resolveTargetRasterMime,
} from "@/lib/media-utils";
import {
  decodeGifBytes,
  encodeGifBlob,
  getGifMetadataFromBytes,
  thinGifFrames,
} from "@/lib/image-ops/gif";

function ensureViewBox(originalSvg: string, optimizedSvg: string): string {
  const viewBoxMatch = originalSvg.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (!viewBoxMatch) return optimizedSvg;
  if (/\bviewBox\s*=/i.test(optimizedSvg)) return optimizedSvg;
  return optimizedSvg.replace(
    /<svg\b([^>]*)>/i,
    `<svg$1 viewBox="${viewBoxMatch[1]}">`
  );
}

async function compressSvgBlob(
  blob: Blob,
  name: string,
  settings: CompressSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  const originalText = await blob.text();
  const dims = parseSvgDimensions(originalText);

  try {
    const { optimize } = await import("svgo/browser");
    const result = optimize(originalText, {
      multipass: true,
      plugins: [
        {
          name: "preset-default",
          params: {
            floatPrecision: settings.svgPrecision,
          },
        },
      ],
    });

    const safeSvg = ensureViewBox(originalText, result.data);
    const compressedBlob = new Blob([safeSvg], { type: "image/svg+xml" });

    if (compressedBlob.size >= blob.size) {
      return {
        blob,
        width: dims.width,
        height: dims.height,
        format: "image/svg+xml",
        metaLabel: "Already optimal (kept original)",
      };
    }

    return {
      blob: compressedBlob,
      width: dims.width,
      height: dims.height,
      format: "image/svg+xml",
      metaLabel: `${formatPercentDelta(blob.size, compressedBlob.size)} (SVG)`,
    };
  } catch {
    // Graceful fallback if SVG optimizer fails on unusual markup
    return {
      blob,
      width: dims.width,
      height: dims.height,
      format: "image/svg+xml",
      metaLabel: `Kept original (${name})`,
    };
  }
}

export async function compressImageBlob(
  blob: Blob,
  name: string,
  settings: CompressSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  if (isSvgFile({ type: blob.type, name })) {
    return compressSvgBlob(blob, name, settings);
  }

  const looksLikeGif =
    blob.type.toLowerCase() === "image/gif" || /\.gif$/i.test(name);
  if (looksLikeGif) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const meta = getGifMetadataFromBytes(bytes);
    if (
      meta &&
      (meta.numFrames > 1 ||
        (meta.numFrames === 1 && settings.outputFormat === "original"))
    ) {
      const decoded = decodeGifBytes(bytes);
      const thinned = thinGifFrames(decoded.frames, settings.gifFrameStep);
      const gifBlob = encodeGifBlob({
        frames: thinned,
        width: decoded.width,
        height: decoded.height,
        loopCount: decoded.loopCount,
        colors: settings.gifColors,
      });

      if (gifBlob.size >= blob.size) {
        return {
          blob,
          width: decoded.width,
          height: decoded.height,
          format: "image/gif",
          metaLabel: "Already optimal (kept original)",
        };
      }

      const delta = formatPercentDelta(blob.size, gifBlob.size);
      const detail =
        thinned.length > 1
          ? `${thinned.length}f · ${settings.gifColors}c`
          : `${settings.gifColors}c`;
      return {
        blob: gifBlob,
        width: decoded.width,
        height: decoded.height,
        format: "image/gif",
        metaLabel: `${delta} (${detail})`,
      };
    }
  }

  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const w = bitmap.width;
    const h = bitmap.height;
    const targetFormat = resolveTargetRasterMime(
      settings.outputFormat,
      blob.type
    );

    const canvas = createWorkCanvas(w, h);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    if (targetFormat === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }

    ctx.drawImage(bitmap, 0, 0);

    let outBlob: Blob;
    if (targetFormat === "image/png" && settings.pngColors > 0) {
      // Real palette quantization via upng-js (MIT, pure JS, zero WASM issues)
      const imageData = ctx.getImageData(0, 0, w, h);
      const rgbaBuffer = imageData.data.buffer.slice(
        imageData.data.byteOffset,
        imageData.data.byteOffset + imageData.data.byteLength
      );
      const UPNG = await import("upng-js");
      const encodeFn = UPNG.encode ?? UPNG.default?.encode;
      const quantized = encodeFn([rgbaBuffer], w, h, settings.pngColors);
      outBlob = new Blob([quantized], { type: "image/png" });
    } else {
      outBlob = await encodeCanvasToBlob(canvas, targetFormat, settings.quality);
    }

    // Never silently inflate same-format output if the original was already tighter
    const sameFormat =
      settings.outputFormat === "original" ||
      blob.type.toLowerCase() === targetFormat;
    if (sameFormat && outBlob.size >= blob.size) {
      return {
        blob,
        width: w,
        height: h,
        format: targetFormat,
        metaLabel: "Already optimal (kept original)",
      };
    }

    const delta = formatPercentDelta(blob.size, outBlob.size);
    if (outBlob.size >= blob.size) {
      return {
        blob: outBlob,
        width: w,
        height: h,
        format: targetFormat,
        metaLabel: `${delta} (larger than input)`,
      };
    }

    return {
      blob: outBlob,
      width: w,
      height: h,
      format: targetFormat,
      metaLabel:
        targetFormat === "image/png" && settings.pngColors > 0
          ? `${delta} (${settings.pngColors} colors)`
          : delta,
    };
  } finally {
    bitmap.close();
  }
}
