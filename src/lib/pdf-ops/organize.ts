import { degrees, PDFDocument } from "pdf-lib";
import type { PdfPageRef } from "./types";

export interface OrganizePdfOutput {
  bytes: Uint8Array;
  pageCount: number;
}

export async function organizePdf(
  sourceBuffers: Uint8Array[],
  pages: PdfPageRef[],
  onProgress?: (current: number, total: number) => void
): Promise<OrganizePdfOutput> {
  if (pages.length === 0) {
    throw new Error("Keep at least one page before exporting.");
  }

  const loadedSources = await Promise.all(
    sourceBuffers.map((buf) => PDFDocument.load(buf))
  );
  const outDoc = await PDFDocument.create();

  for (let i = 0; i < pages.length; i += 1) {
    const ref = pages[i];
    const src = loadedSources[ref.sourceIndex];
    if (!src) {
      throw new Error(`Missing source PDF at index ${ref.sourceIndex}.`);
    }
    const [copied] = await outDoc.copyPages(src, [ref.pageIndex]);
    const currentAngle = copied.getRotation().angle;
    const nextAngle = ((currentAngle + ref.rotation) % 360 + 360) % 360;
    copied.setRotation(degrees(nextAngle));
    outDoc.addPage(copied);
    onProgress?.(i + 1, pages.length);
  }

  const bytes = await outDoc.save();
  return {
    bytes,
    pageCount: pages.length,
  };
}
