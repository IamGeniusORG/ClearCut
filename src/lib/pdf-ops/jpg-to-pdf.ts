import { PageSizes, PDFDocument, rgb } from "pdf-lib";
import { hexToRgb01 } from "./utils";

export type PdfPageSizePreset = "auto" | "a4" | "letter";
export type PdfOrientationPreset = "auto" | "portrait" | "landscape";
export type PdfMarginPreset = "none" | "small" | "large";

export interface ImageToPdfItem {
  name: string;
  bytes: Uint8Array;
  mime: "image/jpeg" | "image/png";
}

export interface ImagesToPdfOptions {
  pageSize: PdfPageSizePreset;
  orientation: PdfOrientationPreset;
  margin: PdfMarginPreset;
  fit: "contain" | "cover";
  backgroundHex?: string;
}

export interface ImagesToPdfOutput {
  bytes: Uint8Array;
  pageCount: number;
}

const MARGIN_PT: Record<PdfMarginPreset, number> = {
  none: 0,
  small: 24,
  large: 48,
};

function resolvePageDimensions(
  imgW: number,
  imgH: number,
  pageSize: PdfPageSizePreset,
  orientation: PdfOrientationPreset,
  marginPt: number
): { width: number; height: number } {
  if (pageSize === "auto") {
    return {
      width: imgW + marginPt * 2,
      height: imgH + marginPt * 2,
    };
  }
  const base = pageSize === "letter" ? PageSizes.Letter : PageSizes.A4;
  const [shortSide, longSide] =
    base[0] <= base[1] ? [base[0], base[1]] : [base[1], base[0]];

  const useLandscape =
    orientation === "landscape"
      ? true
      : orientation === "portrait"
        ? false
        : imgW > imgH;

  return useLandscape
    ? { width: longSide, height: shortSide }
    : { width: shortSide, height: longSide };
}

export async function imagesToPdf(
  items: ImageToPdfItem[],
  options: ImagesToPdfOptions,
  onProgress?: (current: number, total: number) => void
): Promise<ImagesToPdfOutput> {
  if (items.length === 0) {
    throw new Error("Add at least one image to convert.");
  }

  const doc = await PDFDocument.create();
  const marginPt = MARGIN_PT[options.margin];
  const bg = options.backgroundHex
    ? hexToRgb01(options.backgroundHex)
    : null;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const embedded =
      item.mime === "image/png"
        ? await doc.embedPng(item.bytes)
        : await doc.embedJpg(item.bytes);

    const dims = resolvePageDimensions(
      embedded.width,
      embedded.height,
      options.pageSize,
      options.orientation,
      marginPt
    );
    const page = doc.addPage([dims.width, dims.height]);

    if (bg) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: dims.width,
        height: dims.height,
        color: rgb(bg.r, bg.g, bg.b),
      });
    }

    const availW = Math.max(1, dims.width - marginPt * 2);
    const availH = Math.max(1, dims.height - marginPt * 2);
    const scaleX = availW / Math.max(embedded.width, 1);
    const scaleY = availH / Math.max(embedded.height, 1);
    const scale =
      options.fit === "cover"
        ? Math.max(scaleX, scaleY)
        : Math.min(scaleX, scaleY);

    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    const x = (dims.width - drawW) / 2;
    const y = (dims.height - drawH) / 2;

    page.drawImage(embedded, {
      x,
      y,
      width: drawW,
      height: drawH,
    });
    onProgress?.(i + 1, items.length);
  }

  const bytes = await doc.save();
  return { bytes, pageCount: items.length };
}
