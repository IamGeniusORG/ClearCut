import { extractPdfTextPages } from "./text-extract";
import { openPdfDocument, renderPdfPageToCanvas } from "./pdfjs-loader";

export async function pdfToDocxBlob(
  bytes: Uint8Array,
  password?: string
): Promise<{ blob: Blob; pageCount: number }> {
  const pages = await extractPdfTextPages(bytes, password);
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import(
    "docx"
  );

  const allFonts = pages.flatMap((p) => p.lines.map((l) => l.fontSize));
  const sorted = [...allFonts].sort((a, b) => a - b);
  const bodySize =
    sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 12;

  const children: InstanceType<typeof Paragraph>[] = [];
  for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
    const page = pages[pIdx];
    for (const line of page.lines) {
      if (line.fontSize >= bodySize * 1.45) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun(line.text)],
          })
        );
      } else if (line.fontSize >= bodySize * 1.2) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [new TextRun(line.text)],
          })
        );
      } else {
        children.push(new Paragraph({ children: [new TextRun(line.text)] }));
      }
    }
    if (pIdx < pages.length - 1) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
    }
  }

  const doc = new Document({
    sections: [{ children: children.length > 0 ? children : [new Paragraph("")] }],
  });
  const blob = await Packer.toBlob(doc);
  return { blob, pageCount: pages.length };
}

export async function pdfToPptxBlob(
  bytes: Uint8Array,
  password?: string,
  dpi = 144,
  onProgress?: (current: number, total: number) => void
): Promise<{ blob: Blob; pageCount: number }> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const opened = await openPdfDocument(bytes, password);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  const scale = dpi / 72;

  try {
    const total = opened.doc.numPages;
    const canvas = document.createElement("canvas");
    for (let pageNum = 1; pageNum <= total; pageNum += 1) {
      onProgress?.(pageNum, total);
      const page = await opened.doc.getPage(pageNum);
      const vp = page.getViewport({ scale: 1 });
      await renderPdfPageToCanvas(page, canvas, scale);
      page.cleanup();
      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      const slide = pptx.addSlide();

      // Fit image cleanly inside 10 x 5.625 inch 16:9 slide
      const slideW = 10;
      const slideH = 5.625;
      const ratio = vp.width / Math.max(vp.height, 1);
      let w = slideW;
      let h = w / ratio;
      if (h > slideH) {
        h = slideH;
        w = h * ratio;
      }
      slide.addImage({
        data: dataUrl,
        x: (slideW - w) / 2,
        y: (slideH - h) / 2,
        w,
        h,
      });
    }
    canvas.width = 0;
    canvas.height = 0;

    const out = await pptx.write({ outputType: "blob" });
    return { blob: out as Blob, pageCount: total };
  } finally {
    await opened.destroy();
  }
}

export async function pdfToTableData(
  bytes: Uint8Array,
  password?: string
): Promise<{ rows: string[][]; pageCount: number }> {
  const pages = await extractPdfTextPages(bytes, password);
  const rows: string[][] = [];

  for (const page of pages) {
    for (const line of page.lines) {
      if (line.cells.length > 1) {
        // Merge very close horizontal tokens into single cells
        const merged: string[] = [line.cells[0].text];
        let prevX = line.cells[0].x;
        for (let i = 1; i < line.cells.length; i += 1) {
          const cell = line.cells[i];
          if (cell.x - prevX > 22) {
            merged.push(cell.text);
          } else {
            merged[merged.length - 1] += ` ${cell.text}`;
          }
          prevX = cell.x;
        }
        rows.push(merged);
      } else {
        rows.push([line.text]);
      }
    }
  }
  return { rows, pageCount: pages.length };
}

export async function rowsToXlsxBlob(rows: string[][]): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const sheetData = rows.map((row) =>
    row.map((val) => ({
      type: String,
      value: val,
    }))
  );
  return await writeXlsxFile(sheetData).toBlob();
}

export function rowsToCsvBlob(rows: string[][]): Blob {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${cell.replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}
