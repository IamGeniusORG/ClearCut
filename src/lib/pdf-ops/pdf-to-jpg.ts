import { openPdfDocument, renderPdfPageToCanvas } from "./pdfjs-loader";
import { parseFlatPageSelection } from "./range-parser";
import { buildPdfFilename } from "./utils";

export interface PdfToImagesOptions {
  format: "image/jpeg" | "image/png";
  dpi: 72 | 120 | 150 | 200 | 300;
  quality: number; // 0.5 – 1.0 (for JPEG)
  pageRange?: string; // optional 1-based selection
  sourceName: string;
  password?: string;
}

export interface PdfRenderedImage {
  pageNumber: number;
  filename: string;
  blob: Blob;
  width: number;
  height: number;
}

export async function renderPdfPagesToImages(
  bytes: Uint8Array,
  options: PdfToImagesOptions,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<PdfRenderedImage[]> {
  const opened = await openPdfDocument(bytes, options.password);
  const results: PdfRenderedImage[] = [];
  const ext = options.format === "image/png" ? "png" : "jpg";
  // PDF user space is 72 points per inch
  const scale = options.dpi / 72;

  try {
    const totalPages = opened.doc.numPages;
    let indices: number[];
    if (options.pageRange && options.pageRange.trim()) {
      const parsed = parseFlatPageSelection(options.pageRange, totalPages);
      if (parsed.error) throw new Error(parsed.error);
      indices = parsed.indices;
    } else {
      indices = Array.from({ length: totalPages }, (_, i) => i);
    }

    const canvas = document.createElement("canvas");
    for (let i = 0; i < indices.length; i += 1) {
      if (signal?.aborted) {
        throw new DOMException("Conversion cancelled.", "AbortError");
      }
      const pageNum = indices[i] + 1;
      const page = await opened.doc.getPage(pageNum);
      try {
        const rendered = await renderPdfPageToCanvas(page, canvas, scale);
        if (rendered.cancelled) break;
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(new Error(`Failed to encode page ${pageNum}.`)),
            options.format,
            options.format === "image/jpeg" ? options.quality : undefined
          );
        });
        results.push({
          pageNumber: pageNum,
          filename: buildPdfFilename(
            options.sourceName,
            `_page_${String(pageNum).padStart(String(totalPages).length, "0")}`,
            ext
          ),
          blob,
          width: rendered.width,
          height: rendered.height,
        });
      } finally {
        page.cleanup();
      }
      onProgress?.(i + 1, indices.length);
    }
    canvas.width = 0;
    canvas.height = 0;
    return results;
  } finally {
    await opened.destroy();
  }
}
