import type { RotateAction, RotateSettings, ToolOutputMime } from "@/types/studio";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveTargetRasterMime,
} from "@/lib/media-utils";
import {
  decodeGifBytes,
  encodeGifBlob,
  getGifMetadataFromBytes,
  rotateRgbaFrame,
} from "@/lib/image-ops/gif";

const ACTION_LABELS: Record<RotateAction, string> = {
  cw90: "90° CW",
  ccw90: "90° CCW",
  "180": "180°",
  "flip-h": "Flipped H",
  "flip-v": "Flipped V",
};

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
  format: ToolOutputMime;
  skipped: boolean;
  metaLabel: string;
}> {
  if (blob.type.toLowerCase() === "image/gif") {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const meta = getGifMetadataFromBytes(bytes);
    if (
      meta &&
      (meta.numFrames > 1 ||
        (meta.numFrames === 1 && settings.outputFormat === "original"))
    ) {
      // Orientation scope ALWAYS uses logical screen dimensions, never partial sub-frames
      if (!shouldApplyRotation(meta.width, meta.height, settings.scope)) {
        return {
          blob,
          width: meta.width,
          height: meta.height,
          format: "image/gif",
          skipped: true,
          metaLabel: `Skipped (${settings.scope} only)`,
        };
      }

      const decoded = decodeGifBytes(bytes);
      const { width: outW, height: outH } = getRotatedDimensions(
        decoded.width,
        decoded.height,
        settings.action
      );
      const rotatedFrames = decoded.frames.map((frame) => {
        const rotated = rotateRgbaFrame(
          frame.rgba,
          frame.width,
          frame.height,
          settings.action
        );
        return {
          rgba: rotated.rgba,
          width: rotated.width,
          height: rotated.height,
          delayMs: frame.delayMs,
          hasTransparency: frame.hasTransparency,
        };
      });

      const gifBlob = encodeGifBlob({
        frames: rotatedFrames,
        width: outW,
        height: outH,
        loopCount: decoded.loopCount,
        colors: 256,
      });

      return {
        blob: gifBlob,
        width: outW,
        height: outH,
        format: "image/gif",
        skipped: false,
        metaLabel:
          decoded.frames.length > 1
            ? `${ACTION_LABELS[settings.action]} · ${decoded.frames.length}f GIF`
            : `${ACTION_LABELS[settings.action]} · GIF`,
      };
    }
  }

  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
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

    return {
      blob: encoded,
      width: outW,
      height: outH,
      format: targetFormat,
      skipped: false,
      metaLabel: ACTION_LABELS[settings.action],
    };
  } finally {
    bitmap.close();
  }
}
