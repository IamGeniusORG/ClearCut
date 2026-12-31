import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { hexToRgb01 } from "./utils";

export type PageNumberPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type PageNumberFont = "helvetica" | "times" | "courier";

export interface PageNumbersOptions {
  position: PageNumberPosition;
  format: string; // e.g. "{n}", "Page {n}", "{n} / {total}", "Page {n} of {total}"
  startNumber: number;
  firstPageToNumber: number; // 1-based page index in document
  fontSize: number;
  marginPt: number;
  colorHex: string;
  opacity: number;
  fontFamily: PageNumberFont;
}

export interface PageNumbersOutput {
  bytes: Uint8Array;
  pageCount: number;
  stampedCount: number;
}

function resolveStandardFont(font: PageNumberFont): StandardFonts {
  switch (font) {
    case "times":
      return StandardFonts.TimesRoman;
    case "courier":
      return StandardFonts.Courier;
    case "helvetica":
    default:
      return StandardFonts.Helvetica;
  }
}

export async function addPageNumbers(
  sourceBytes: Uint8Array,
  options: PageNumbersOptions
): Promise<PageNumbersOutput> {
  const doc = await PDFDocument.load(sourceBytes);
  const pages = doc.getPages();
  const totalPages = pages.length;
  const font = await doc.embedFont(resolveStandardFont(options.fontFamily));
  const color = hexToRgb01(options.colorHex);
  const safeOpacity = Math.min(1, Math.max(0.05, options.opacity));
  const safeFontSize = Math.min(72, Math.max(6, options.fontSize));
  const safeMargin = Math.min(144, Math.max(8, options.marginPt));
  const firstIdx = Math.max(0, Math.floor(options.firstPageToNumber) - 1);
  const template = options.format.trim() || "{n}";
  const displayTotal = Math.max(1, totalPages - firstIdx + options.startNumber - 1);

  let stampedCount = 0;
  for (let i = firstIdx; i < totalPages; i += 1) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const num = options.startNumber + (i - firstIdx);
    const label = template
      .replaceAll("{n}", String(num))
      .replaceAll("{total}", String(displayTotal))
      .replaceAll("{page}", String(i + 1))
      .replaceAll("{pages}", String(totalPages));

    const textWidth = font.widthOfTextAtSize(label, safeFontSize);
    const textHeight = font.heightAtSize(safeFontSize);

    let x = safeMargin;
    if (options.position.endsWith("center")) {
      x = (width - textWidth) / 2;
    } else if (options.position.endsWith("right")) {
      x = width - textWidth - safeMargin;
    }

    const y = options.position.startsWith("top")
      ? height - safeMargin - textHeight * 0.8
      : safeMargin;

    page.drawText(label, {
      x,
      y,
      size: safeFontSize,
      font,
      color: rgb(color.r, color.g, color.b),
      opacity: safeOpacity,
    });
    stampedCount += 1;
  }

  const bytes = await doc.save();
  return { bytes, pageCount: totalPages, stampedCount };
}
