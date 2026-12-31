import { degrees, PDFDocument } from "pdf-lib";
import { resolveScopeIndices } from "./range-parser";

export interface RotatePdfOptions {
  angle: 90 | 180 | 270;
  scope: "all" | "odd" | "even" | "custom";
  customExpression?: string;
}

export interface RotatePdfOutput {
  bytes: Uint8Array;
  pageCount: number;
  rotatedCount: number;
}

export async function rotatePdf(
  sourceBytes: Uint8Array,
  options: RotatePdfOptions
): Promise<RotatePdfOutput> {
  const doc = await PDFDocument.load(sourceBytes);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(
    pages.length,
    options.scope,
    options.customExpression
  );
  if (error) {
    throw new Error(error);
  }

  for (const idx of indices) {
    const page = pages[idx];
    const current = page.getRotation().angle;
    const next = ((current + options.angle) % 360 + 360) % 360;
    page.setRotation(degrees(next));
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: pages.length,
    rotatedCount: indices.length,
  };
}
