import type {
  OutputFormat,
  WatermarkAnchor,
  WatermarkSettings,
} from "@/types/studio";
import {
  createWorkCanvas,
  decodeSvgToImageElement,
  encodeCanvasToBlob,
  isSvgFile,
  resolveTargetRasterMime,
} from "@/lib/media-utils";

const FONT_STACKS: Record<WatermarkSettings["fontFamily"], string> = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

function computeAnchorPoint(
  canvasW: number,
  canvasH: number,
  anchor: WatermarkAnchor,
  padding: number
): { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline } {
  const padX = Math.max(0, padding);
  const padY = Math.max(0, padding);

  let x = canvasW / 2;
  let align: CanvasTextAlign = "center";
  if (anchor.endsWith("left")) {
    x = padX;
    align = "left";
  } else if (anchor.endsWith("right")) {
    x = canvasW - padX;
    align = "right";
  }

  let y = canvasH / 2;
  let baseline: CanvasTextBaseline = "middle";
  if (anchor.startsWith("top")) {
    y = padY;
    baseline = "top";
  } else if (anchor.startsWith("bottom")) {
    y = canvasH - padY;
    baseline = "bottom";
  }

  return { x, y, align, baseline };
}

export async function watermarkImageBlob(
  blob: Blob,
  settings: WatermarkSettings,
  logoBlob?: Blob | null
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: OutputFormat;
  metaLabel: string;
}> {
  const bitmap = await createImageBitmap(blob);
  let logoBitmap: ImageBitmap | null = null;
  let logoSvg: {
    image: HTMLImageElement;
    width: number;
    height: number;
    cleanup: () => void;
  } | null = null;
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

    const alpha = Math.max(0, Math.min(1, settings.opacity / 100));
    const radians = (settings.rotation * Math.PI) / 180;
    const paddingPx = Math.round((Math.min(w, h) * settings.padding) / 100);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (settings.type === "image" && logoBlob) {
      let logoSource: CanvasImageSource;
      let naturalLogoW: number;
      let naturalLogoH: number;

      if (
        isSvgFile({
          type: logoBlob.type,
          name: "name" in logoBlob ? String((logoBlob as File).name) : undefined,
        })
      ) {
        logoSvg = await decodeSvgToImageElement(logoBlob);
        logoSource = logoSvg.image;
        naturalLogoW = logoSvg.width;
        naturalLogoH = logoSvg.height;
      } else {
        logoBitmap = await createImageBitmap(logoBlob);
        logoSource = logoBitmap;
        naturalLogoW = logoBitmap.width;
        naturalLogoH = logoBitmap.height;
      }

      const scaleFactor = Math.max(5, Math.min(100, settings.imageScale)) / 100;
      const logoW = Math.max(16, Math.round(w * scaleFactor));
      const logoH = Math.max(
        16,
        Math.round((logoW / Math.max(1, naturalLogoW)) * naturalLogoH)
      );

      if (settings.tiled) {
        const stepX = logoW + Math.max(24, settings.tileGap);
        const stepY = logoH + Math.max(24, settings.tileGap);
        for (let cy = -h; cy < h * 2; cy += stepY) {
          for (let cx = -w; cx < w * 2; cx += stepX) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(radians);
            ctx.drawImage(logoSource, -logoW / 2, -logoH / 2, logoW, logoH);
            ctx.restore();
          }
        }
      } else {
        const pos = computeAnchorPoint(w, h, settings.anchor, paddingPx);
        let drawX = pos.x;
        let drawY = pos.y;
        if (pos.align === "left") drawX += logoW / 2;
        else if (pos.align === "right") drawX -= logoW / 2;
        if (pos.baseline === "top") drawY += logoH / 2;
        else if (pos.baseline === "bottom") drawY -= logoH / 2;

        ctx.translate(drawX, drawY);
        ctx.rotate(radians);
        ctx.drawImage(logoSource, -logoW / 2, -logoH / 2, logoW, logoH);
      }
    } else if (settings.text.trim().length > 0) {
      const text = settings.text;
      // Scale font relative to image diagonal/width so 1000px & 2000px photos look consistent
      const scaledFontPx = Math.max(
        12,
        Math.round((settings.fontSize / 1000) * Math.max(w, h))
      );
      ctx.font = `700 ${scaledFontPx}px ${FONT_STACKS[settings.fontFamily]}`;
      ctx.fillStyle = settings.color;
      ctx.strokeStyle = settings.strokeColor;
      ctx.lineWidth = Math.max(0, settings.strokeWidth);
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = Math.max(2, Math.round(scaledFontPx * 0.08));

      const drawTextAt = (
        x: number,
        y: number,
        align: CanvasTextAlign,
        baseline: CanvasTextBaseline
      ) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(radians);
        ctx.textAlign = align;
        ctx.textBaseline = baseline;
        if (settings.strokeWidth > 0) {
          ctx.strokeText(text, 0, 0);
        }
        ctx.fillText(text, 0, 0);
        ctx.restore();
      };

      if (settings.tiled) {
        const metrics = ctx.measureText(text);
        const stepX = Math.max(80, metrics.width + settings.tileGap);
        const stepY = Math.max(60, scaledFontPx * 2 + settings.tileGap);
        for (let cy = -h * 0.5; cy < h * 1.5; cy += stepY) {
          for (let cx = -w * 0.5; cx < w * 1.5; cx += stepX) {
            drawTextAt(cx, cy, "center", "middle");
          }
        }
      } else {
        const pos = computeAnchorPoint(w, h, settings.anchor, paddingPx);
        drawTextAt(pos.x, pos.y, pos.align, pos.baseline);
      }
    }

    ctx.restore();

    const encoded = await encodeCanvasToBlob(
      canvas,
      targetFormat,
      settings.quality
    );

    return {
      blob: encoded,
      width: w,
      height: h,
      format: targetFormat,
      metaLabel: settings.tiled
        ? `Tiled (${settings.opacity}%)`
        : `${settings.anchor.replace("-", " ")} (${settings.opacity}%)`,
    };
  } finally {
    bitmap.close();
    logoBitmap?.close();
    logoSvg?.cleanup();
  }
}
