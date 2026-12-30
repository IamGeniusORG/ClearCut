import type { ResizeSettings, ToolOutputMime } from "@/types/studio";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  isSvgFile,
  parseSvgDimensions,
  resolveTargetRasterMime,
  scaleSvgMarkup,
} from "@/lib/media-utils";
import {
  MAX_GIF_SIDE,
  decodeGifBytes,
  encodeGifBlob,
  getGifMetadataFromBytes,
  resizeRgbaFrame,
} from "@/lib/image-ops/gif";

const MAX_OUTPUT_SIDE = 8192;

export function computeTargetDimensions(
  srcW: number,
  srcH: number,
  settings: ResizeSettings
): { width: number; height: number; wasCapped: boolean } {
  let targetW = srcW;
  let targetH = srcH;

  if (settings.mode === "percent") {
    const ratio = Math.max(1, settings.percent) / 100;
    targetW = Math.round(srcW * ratio);
    targetH = Math.round(srcH * ratio);
  } else {
    const reqW = Math.max(0, Math.round(settings.width));
    const reqH = Math.max(0, Math.round(settings.height));

    if (settings.maintainAspect) {
      if (reqW > 0 && reqH > 0) {
        const scale = Math.min(reqW / srcW, reqH / srcH);
        targetW = Math.round(srcW * scale);
        targetH = Math.round(srcH * scale);
      } else if (reqW > 0) {
        targetW = reqW;
        targetH = Math.round((reqW / srcW) * srcH);
      } else if (reqH > 0) {
        targetH = reqH;
        targetW = Math.round((reqH / srcH) * srcW);
      }
    } else {
      targetW = reqW > 0 ? reqW : srcW;
      targetH = reqH > 0 ? reqH : srcH;
    }
  }

  let wasCapped = false;
  if (settings.doNotEnlarge && (targetW > srcW || targetH > srcH)) {
    const downScale = Math.min(srcW / targetW, srcH / targetH, 1);
    targetW = Math.round(targetW * downScale);
    targetH = Math.round(targetH * downScale);
    wasCapped = true;
  }

  if (targetW > MAX_OUTPUT_SIDE || targetH > MAX_OUTPUT_SIDE) {
    const clampScale = Math.min(
      MAX_OUTPUT_SIDE / targetW,
      MAX_OUTPUT_SIDE / targetH
    );
    targetW = Math.round(targetW * clampScale);
    targetH = Math.round(targetH * clampScale);
    wasCapped = true;
  }

  return {
    width: Math.max(1, targetW),
    height: Math.max(1, targetH),
    wasCapped,
  };
}

export async function resizeImageBlob(
  blob: Blob,
  name: string,
  settings: ResizeSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
}> {
  if (isSvgFile({ type: blob.type, name })) {
    const svgText = await blob.text();
    const orig = parseSvgDimensions(svgText);
    const target = computeTargetDimensions(orig.width, orig.height, settings);
    const scaledSvg = scaleSvgMarkup(svgText, target.width, target.height);
    const outBlob = new Blob([scaledSvg], { type: "image/svg+xml" });
    return {
      blob: outBlob,
      width: target.width,
      height: target.height,
      format: "image/svg+xml",
      metaLabel: `${orig.width}×${orig.height} → ${target.width}×${target.height}`,
    };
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
      // Compute target dimensions from the GIF logical screen dimensions
      const rawTarget = computeTargetDimensions(
        meta.width,
        meta.height,
        settings
      );
      let targetW = rawTarget.width;
      let targetH = rawTarget.height;
      let wasCapped = rawTarget.wasCapped;

      if (targetW > MAX_GIF_SIDE || targetH > MAX_GIF_SIDE) {
        const gifClamp = Math.min(
          MAX_GIF_SIDE / targetW,
          MAX_GIF_SIDE / targetH
        );
        targetW = Math.max(1, Math.round(targetW * gifClamp));
        targetH = Math.max(1, Math.round(targetH * gifClamp));
        wasCapped = true;
      }

      const decoded = decodeGifBytes(bytes);
      const resizedFrames = decoded.frames.map((frame) => ({
        rgba: resizeRgbaFrame(
          frame.rgba,
          frame.width,
          frame.height,
          targetW,
          targetH
        ),
        width: targetW,
        height: targetH,
        delayMs: frame.delayMs,
        hasTransparency: frame.hasTransparency,
      }));

      const gifBlob = encodeGifBlob({
        frames: resizedFrames,
        width: targetW,
        height: targetH,
        loopCount: decoded.loopCount,
        colors: 256,
      });

      const framesNote =
        decoded.frames.length > 1 ? ` · ${decoded.frames.length}f GIF` : " · GIF";
      return {
        blob: gifBlob,
        width: targetW,
        height: targetH,
        format: "image/gif",
        metaLabel: `${meta.width}×${meta.height} → ${targetW}×${targetH}${framesNote}${wasCapped ? " (capped)" : ""}`,
      };
    }
  }

  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const target = computeTargetDimensions(srcW, srcH, settings);
    const targetFormat = resolveTargetRasterMime(
      settings.outputFormat,
      blob.type
    );

    const canvas = createWorkCanvas(target.width, target.height);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    if (targetFormat === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, target.width, target.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);

    const encoded = await encodeCanvasToBlob(
      canvas,
      targetFormat,
      settings.quality
    );

    return {
      blob: encoded,
      width: target.width,
      height: target.height,
      format: targetFormat,
      metaLabel: `${srcW}×${srcH} → ${target.width}×${target.height}${target.wasCapped ? " (capped)" : ""}`,
    };
  } finally {
    bitmap.close();
  }
}
