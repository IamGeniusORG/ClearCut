import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { resolveScopeIndices } from "./range-parser";
import { hexToRgb01 } from "./utils";

export type PdfWatermarkPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "tiled";

export interface PdfWatermarkOptions {
  mode: "text" | "image";
  text?: string;
  fontSize?: number;
  colorHex?: string;
  imageBytes?: Uint8Array;
  imageMime?: "image/png" | "image/jpeg";
  imageScale?: number; // 0.1 – 1.0 fraction of page width
  opacity: number;
  rotationDeg: number;
  position: PdfWatermarkPosition;
  scope: "all" | "odd" | "even" | "first" | "custom";
  customExpression?: string;
}

export interface PdfWatermarkOutput {
  bytes: Uint8Array;
  pageCount: number;
  stampedCount: number;
}

function computeAnchor(
  position: Exclude<PdfWatermarkPosition, "tiled">,
  pageW: number,
  pageH: number,
  boxW: number,
  boxH: number,
  margin = 36
): { x: number; y: number } {
  let x = (pageW - boxW) / 2;
  if (position.endsWith("left")) x = margin;
  else if (position.endsWith("right")) x = pageW - boxW - margin;

  let y = (pageH - boxH) / 2;
  if (position.startsWith("top")) y = pageH - boxH - margin;
  else if (position.startsWith("bottom")) y = margin;

  return { x, y };
}

export async function addPdfWatermark(
  sourceBytes: Uint8Array,
  options: PdfWatermarkOptions
): Promise<PdfWatermarkOutput> {
  const doc = await PDFDocument.load(sourceBytes);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(
    pages.length,
    options.scope,
    options.customExpression
  );
  if (error) throw new Error(error);

  const safeOpacity = Math.min(1, Math.max(0.05, options.opacity));
  const angle = degrees(options.rotationDeg);

  if (options.mode === "image") {
    if (!options.imageBytes || options.imageBytes.byteLength === 0) {
      throw new Error("Upload a watermark image first.");
    }
    const embedded =
      options.imageMime === "image/jpeg"
        ? await doc.embedJpg(options.imageBytes)
        : await doc.embedPng(options.imageBytes);
    const scaleFrac = Math.min(1, Math.max(0.05, options.imageScale ?? 0.25));

    for (const idx of indices) {
      const page = pages[idx];
      const { width, height } = page.getSize();
      const targetW = width * scaleFrac;
      const ratio = embedded.height / Math.max(embedded.width, 1);
      const targetH = targetW * ratio;

      if (options.position === "tiled") {
        const stepX = Math.max(targetW * 1.4, 140);
        const stepY = Math.max(targetH * 1.6, 120);
        for (let y = 20; y < height + stepY; y += stepY) {
          for (let x = 20; x < width + stepX; x += stepX) {
            page.drawImage(embedded, {
              x,
              y,
              width: targetW,
              height: targetH,
              opacity: safeOpacity,
              rotate: angle,
            });
          }
        }
      } else {
        const pos = computeAnchor(options.position, width, height, targetW, targetH);
        page.drawImage(embedded, {
          x: pos.x,
          y: pos.y,
          width: targetW,
          height: targetH,
          opacity: safeOpacity,
          rotate: angle,
        });
      }
    }
  } else {
    const text = (options.text ?? "").trim();
    if (!text) {
      throw new Error("Enter watermark text first.");
    }
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontSize = Math.min(144, Math.max(8, options.fontSize ?? 44));
    const color = hexToRgb01(options.colorHex ?? "#0f172a");
    const textW = font.widthOfTextAtSize(text, fontSize);
    const textH = font.heightAtSize(fontSize);

    for (const idx of indices) {
      const page = pages[idx];
      const { width, height } = page.getSize();

      if (options.position === "tiled") {
        const stepX = Math.max(textW + 90, 190);
        const stepY = Math.max(textH + 110, 150);
        for (let y = 24; y < height + stepY; y += stepY) {
          for (let x = 24; x < width + stepX; x += stepX) {
            page.drawText(text, {
              x,
              y,
              size: fontSize,
              font,
              color: rgb(color.r, color.g, color.b),
              opacity: safeOpacity,
              rotate: angle,
            });
          }
        }
      } else {
        const pos = computeAnchor(options.position, width, height, textW, textH);
        page.drawText(text, {
          x: pos.x,
          y: pos.y,
          size: fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
          opacity: safeOpacity,
          rotate: angle,
        });
      }
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: pages.length,
    stampedCount: indices.length,
  };
}
