import type { OutputFormat, RotateAction, RotateSettings } from "@/types/studio";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveTargetRasterMime,
} from "@/lib/media-utils";

export function shouldApplyRotation(
  width: number,
  height: number,
  scope: RotateSettings["scope"]
): boolean {
  if (scope === "all") return true;
  if (scope === "landscape") return width > height;
  if (scope === "portrait") return height > width;
  return true;
}

export function getRotatedDimensions(
  width: number,
  height: number,
  action: RotateAction
): { width: number; height: number } {
  if (action === "cw90" || action === "ccw90") {
    return { width: height, height: width };
  }
  return { width, height };
}

export async function rotateImageBlob(
  blob: Blob,
  settings: RotateSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: OutputFormat;
  skipped: boolean;
  metaLabel: string;
}> {
  const bitmap = await createImageBitmap(blob);
  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const targetFormat = resolveTargetRasterMime(
      settings.outputFormat,
      blob.type
    );

    if (!shouldApplyRotation(srcW, srcH, settings.scope)) {
      return {
        blob,
        width: srcW,
        height: srcH,
        format: targetFormat,
        skipped: true,
        metaLabel: `Skipped (${settings.scope} only)`,
      };
    }

    const { width: outW, height: outH } = getRotatedDimensions(
      srcW,
      srcH,
      settings.action
    );
    const canvas = createWorkCanvas(outW, outH);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    if (targetFormat === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    switch (settings.action) {
      case "cw90":
        ctx.rotate(Math.PI / 2);
        break;
      case "ccw90":
        ctx.rotate(-Math.PI / 2);
        break;
      case "180":
        ctx.rotate(Math.PI);
        break;
      case "flip-h":
        ctx.scale(-1, 1);
        break;
      case "flip-v":
        ctx.scale(1, -1);
        break;
    }
    ctx.drawImage(bitmap, -srcW / 2, -srcH / 2);
    ctx.restore();

    const encoded = await encodeCanvasToBlob(
      canvas,
      targetFormat,
      settings.quality
    );

    const actionLabels: Record<RotateAction, string> = {
      cw90: "90° CW",
      ccw90: "90° CCW",
      "180": "180°",
      "flip-h": "Flipped H",
      "flip-v": "Flipped V",
    };

    return {
      blob: encoded,
      width: outW,
      height: outH,
      format: targetFormat,
      skipped: false,
      metaLabel: actionLabels[settings.action],
    };
  } finally {
    bitmap.close();
  }
}
