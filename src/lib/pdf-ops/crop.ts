import { PDFDocument } from "pdf-lib";
import { resolveScopeIndices } from "./range-parser";

export interface CropPdfMargins {
  topPt: number;
  rightPt: number;
  bottomPt: number;
  leftPt: number;
}

export interface CropPdfOptions {
  margins: CropPdfMargins;
  scope: "all" | "odd" | "even" | "custom";
  customExpression?: string;
}

export async function cropPdf(
  sourceBytes: Uint8Array,
  options: CropPdfOptions
): Promise<{ bytes: Uint8Array; pageCount: number; croppedCount: number }> {
  const doc = await PDFDocument.load(sourceBytes);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(
    pages.length,
    options.scope,
    options.customExpression
  );
  if (error) throw new Error(error);

  const { topPt, rightPt, bottomPt, leftPt } = options.margins;
  for (const idx of indices) {
    const page = pages[idx];
    const box = page.getMediaBox();
    const x = box.x + Math.max(0, leftPt);
    const y = box.y + Math.max(0, bottomPt);
    const w = Math.max(24, box.width - Math.max(0, leftPt) - Math.max(0, rightPt));
    const h = Math.max(24, box.height - Math.max(0, topPt) - Math.max(0, bottomPt));
    page.setCropBox(x, y, w, h);
    page.setMediaBox(x, y, w, h);
  }

  const bytes = await doc.save();
  return { bytes, pageCount: pages.length, croppedCount: indices.length };
}
