import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { openPdfDocument, renderPdfPageToCanvas } from "./pdfjs-loader";

export interface OcrPdfOptions {
  language: string; // e.g. "eng", "spa", "fra", "deu"
  dpi?: number;
  password?: string;
}

export interface OcrPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  extractedText: string;
}

/**
 * Lazy local OCR via tesseract.js (Apache-2.0). Language traineddata downloads
 * only on demand and is cached locally in IndexedDB by Tesseract.
 * Embeds an invisible searchable text layer over each page image.
 */
export async function runOcrOnPdf(
  sourceBytes: Uint8Array,
  options: OcrPdfOptions,
  onProgress?: (label: string, percent: number) => void,
  signal?: AbortSignal
): Promise<OcrPdfResult> {
  if (signal?.aborted) {
    throw new DOMException("OCR cancelled.", "AbortError");
  }
  onProgress?.("Loading Tesseract OCR engine…", 5);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(options.language, undefined, {
    logger: (msg) => {
      if (msg.status === "recognizing text" && typeof msg.progress === "number") {
        onProgress?.(
          `Recognizing text (${Math.round(msg.progress * 100)}%)…`,
          Math.min(95, Math.round(msg.progress * 100))
        );
      }
    },
  });

  if (signal?.aborted) {
    await worker.terminate();
    throw new DOMException("OCR cancelled.", "AbortError");
  }

  const opened = await openPdfDocument(sourceBytes, options.password);
  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);
  const pageTexts: string[] = [];
  const scale = (options.dpi ?? 150) / 72;

  try {
    const canvas = document.createElement("canvas");
    const total = opened.doc.numPages;

    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      if (signal?.aborted) {
        throw new DOMException("OCR cancelled.", "AbortError");
      }
      onProgress?.(`OCR page ${pageNum} of ${total}…`, Math.round(((pageNum - 1) / total) * 90) + 5);
      const page = await opened.doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      await renderPdfPageToCanvas(page, canvas, scale);
      page.cleanup();

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Could not capture page ${pageNum}.`))),
          "image/jpeg",
          0.86
        );
      });
      const imgBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const { data } = await worker.recognize(pngBlob);
      const cleanText = data.text.trim();
      pageTexts.push(`--- Page ${pageNum} ---\n${cleanText}`);

      const embedded = await outDoc.embedJpg(imgBytes);
      const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height,
      });

      // Invisible searchable WinAnsi text layer (sanitized so standard font never throws)
      if (cleanText) {
        const lines = cleanText.split(/\r?\n/).slice(0, 120);
        const lineStep = Math.max(8, (baseVp.height - 40) / Math.max(lines.length, 1));
        for (let idx = 0; idx < lines.length; idx += 1) {
          const safeLine = lines[idx].replace(/[^\x20-\x7E]/g, " ").trim();
          if (!safeLine) continue;
          outPage.drawText(safeLine, {
            x: 20,
            y: baseVp.height - 24 - idx * lineStep,
            size: 8,
            font,
            color: rgb(0, 0, 0),
            opacity: 0.01,
          });
        }
      }
    }

    canvas.width = 0;
    canvas.height = 0;
    const bytes = await outDoc.save();
    return {
      bytes,
      pageCount: total,
      extractedText: pageTexts.join("\n\n"),
    };
  } finally {
    await worker.terminate();
    await opened.destroy();
  }
}
