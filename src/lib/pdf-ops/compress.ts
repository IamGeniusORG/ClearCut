import { PDFDocument } from "pdf-lib";
import { openPdfDocument, renderPdfPageToCanvas } from "./pdfjs-loader";
import { getQpdf } from "./qpdf-client";

export type PdfCompressMode = "lossless" | "balanced" | "strong";

export interface CompressPdfResult {
  bytes: Uint8Array;
  originalBytes: number;
  pageCount: number;
  mode: PdfCompressMode;
  keptOriginal: boolean;
  warnings: string[];
}

export async function compressPdf(
  sourceBytes: Uint8Array,
  mode: PdfCompressMode,
  password?: string,
  onProgress?: (label: string, percent: number) => void
): Promise<CompressPdfResult> {
  const originalBytes = sourceBytes.byteLength;
  const warnings: string[] = [];

  if (mode === "lossless") {
    onProgress?.("Optimizing PDF streams with qpdf…", 30);
    try {
      const qpdf = await getQpdf();
      const info = await qpdf.info(sourceBytes, { password });
      const { output, warnings: qpdfWarnings } = await qpdf.compress(sourceBytes, {
        password,
        level: 9,
      });
      warnings.push(...qpdfWarnings);
      if (output.byteLength >= originalBytes) {
        return {
          bytes: sourceBytes,
          originalBytes,
          pageCount: info.pageCount,
          mode,
          keptOriginal: true,
          warnings: [
            ...warnings,
            "PDF streams were already well-compressed — kept the original file.",
          ],
        };
      }
      return {
        bytes: new Uint8Array(output),
        originalBytes,
        pageCount: info.pageCount,
        mode,
        keptOriginal: false,
        warnings,
      };
    } catch {
      // Fall back to pdf-lib object-stream rebuild
      onProgress?.("Rebuilding PDF object streams…", 50);
      const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
      const rebuilt = await doc.save({ useObjectStreams: true });
      const keptOriginal = rebuilt.byteLength >= originalBytes;
      return {
        bytes: keptOriginal ? sourceBytes : rebuilt,
        originalBytes,
        pageCount: doc.getPageCount(),
        mode,
        keptOriginal,
        warnings: keptOriginal
          ? ["Output was not smaller than original — kept original file."]
          : [],
      };
    }
  }

  // Balanced / Strong rasterize mode
  const dpi = mode === "strong" ? 96 : 135;
  const jpegQuality = mode === "strong" ? 0.55 : 0.72;
  const scale = dpi / 72;

  const opened = await openPdfDocument(sourceBytes, password);
  try {
    const outDoc = await PDFDocument.create();
    const canvas = document.createElement("canvas");
    const total = opened.doc.numPages;

    for (let i = 1; i <= total; i += 1) {
      onProgress?.(`Compressing page ${i} of ${total}…`, Math.round((i / total) * 90));
      const page = await opened.doc.getPage(i);
      const baseVp = page.getViewport({ scale: 1 });
      await renderPdfPageToCanvas(page, canvas, scale);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Encode failed on page ${i}.`))),
          "image/jpeg",
          jpegQuality
        );
      });
      page.cleanup();
      const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(jpg, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
    }
    canvas.width = 0;
    canvas.height = 0;

    onProgress?.("Saving compressed PDF…", 96);
    const bytes = await outDoc.save({ useObjectStreams: true });
    if (bytes.byteLength >= originalBytes) {
      return {
        bytes: sourceBytes,
        originalBytes,
        pageCount: total,
        mode,
        keptOriginal: true,
        warnings: [
          "Rasterized output was larger than original — kept the smaller original file.",
        ],
      };
    }
    return {
      bytes,
      originalBytes,
      pageCount: total,
      mode,
      keptOriginal: false,
      warnings: ["Rasterized mode flattens selectable text into images."],
    };
  } finally {
    await opened.destroy();
  }
}
