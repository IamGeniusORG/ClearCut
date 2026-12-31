import { PDFDocument } from "pdf-lib";
import { openPdfDocument, renderPdfPageToCanvas } from "./pdfjs-loader";

export interface PdfRedactionBox {
  id: string;
  pageNumber: number; // 1-based
  /** Normalized 0..1 relative to top-left of rendered page */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  colorHex?: string;
}

/**
 * TRUE permanent redaction: pages containing any redaction box are rasterized,
 * permanently painted over with opaque blackout rectangles, and replaced with
 * flat images so hidden underlying text cannot be copied or extracted.
 */
export async function redactPdf(
  sourceBytes: Uint8Array,
  boxes: PdfRedactionBox[],
  password?: string,
  dpi = 150,
  onProgress?: (label: string, percent: number) => void
): Promise<{ bytes: Uint8Array; pageCount: number; redactedPages: number[] }> {
  if (boxes.length === 0) {
    throw new Error("Draw at least one redaction box first.");
  }

  const byPage = new Map<number, PdfRedactionBox[]>();
  for (const box of boxes) {
    const list = byPage.get(box.pageNumber) ?? [];
    list.push(box);
    byPage.set(box.pageNumber, list);
  }

  const sourceDoc = await PDFDocument.load(sourceBytes);
  const outDoc = await PDFDocument.create();
  const opened = await openPdfDocument(sourceBytes, password);
  const total = opened.doc.numPages;
  const scale = dpi / 72;
  const redactedPages: number[] = [];

  try {
    const canvas = document.createElement("canvas");
    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      const pageBoxes = byPage.get(pageNum);
      onProgress?.(
        pageBoxes ? `Flattening & redacting page ${pageNum}…` : `Copying page ${pageNum}…`,
        Math.round((pageNum / total) * 95)
      );

      if (!pageBoxes || pageBoxes.length === 0) {
        const [copied] = await outDoc.copyPages(sourceDoc, [pageNum - 1]);
        outDoc.addPage(copied);
        continue;
      }

      const page = await opened.doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const rendered = await renderPdfPageToCanvas(page, canvas, scale);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        for (const box of pageBoxes) {
          ctx.fillStyle = box.colorHex ?? "#000000";
          ctx.fillRect(
            Math.floor(box.xPct * rendered.width),
            Math.floor(box.yPct * rendered.height),
            Math.ceil(box.widthPct * rendered.width),
            Math.ceil(box.heightPct * rendered.height)
          );
        }
      }
      page.cleanup();

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Redaction encode failed on page ${pageNum}.`))),
          "image/png"
        );
      });
      const embedded = await outDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
      const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(embedded, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
      redactedPages.push(pageNum);
    }
    canvas.width = 0;
    canvas.height = 0;

    // Clear metadata so sensitive titles/authors aren't leaked either
    outDoc.setTitle("");
    outDoc.setAuthor("");
    outDoc.setSubject("");
    outDoc.setKeywords([]);

    const bytes = await outDoc.save();
    return { bytes, pageCount: total, redactedPages };
  } finally {
    await opened.destroy();
  }
}
