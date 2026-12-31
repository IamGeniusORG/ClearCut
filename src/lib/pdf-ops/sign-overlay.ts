import { PDFDocument } from "pdf-lib";

export interface PdfOverlayItem {
  id: string;
  pageNumber: number; // 1-based
  imageBytes: Uint8Array;
  imageMime: "image/png" | "image/jpeg";
  /** Normalized coordinates (0..1) relative to page top-left */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  opacity?: number;
}

/**
 * Stamps visual PNG/JPG overlays (signatures, annotations, stamps, shapes)
 * onto specific PDF pages using top-left normalized coordinates.
 */
export async function applyPdfOverlays(
  sourceBytes: Uint8Array,
  overlays: PdfOverlayItem[]
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.load(sourceBytes);
  const pages = doc.getPages();

  for (const item of overlays) {
    const page = pages[item.pageNumber - 1];
    if (!page) continue;
    const { width, height } = page.getSize();
    const embedded =
      item.imageMime === "image/jpeg"
        ? await doc.embedJpg(item.imageBytes)
        : await doc.embedPng(item.imageBytes);

    const drawW = width * item.widthPct;
    const drawH = height * item.heightPct;
    const x = width * item.xPct;
    const y = height - height * item.yPct - drawH;

    page.drawImage(embedded, {
      x,
      y,
      width: drawW,
      height: drawH,
      opacity: item.opacity ?? 1,
    });
  }

  const bytes = await doc.save();
  return { bytes, pageCount: pages.length };
}
