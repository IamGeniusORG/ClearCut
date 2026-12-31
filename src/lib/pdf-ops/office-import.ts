import JSZip from "jszip";
import { PageSizes, PDFDocument, StandardFonts, rgb } from "pdf-lib";

function sanitizeWinAnsi(text: string): string {
  return text
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u201C", '"')
    .replaceAll("\u201D", '"')
    .replaceAll("\u2013", "-")
    .replaceAll("\u2014", "--")
    .replaceAll("\u2026", "...")
    .replaceAll("\u00A0", " ")
    .replaceAll("\t", "  ")
    .replace(/[^\x20-\x7E]/g, " ");
}

function wrapText(
  text: string,
  maxWidth: number,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fontSize: number
): string[] {
  const clean = sanitizeWinAnsi(text);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export async function renderTextLinesToPdf(
  lines: string[],
  options?: { title?: string; fontSize?: number; landscape?: boolean }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.create();
  if (options?.title) doc.setTitle(options.title);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontSize = options?.fontSize ?? 11;
  const lineH = fontSize * 1.45;
  const margin = 48;
  const size: [number, number] = options?.landscape
    ? [PageSizes.A4[1], PageSizes.A4[0]]
    : [PageSizes.A4[0], PageSizes.A4[1]];

  let page = doc.addPage(size);
  let y = size[1] - margin;
  const maxW = size[0] - margin * 2;

  for (const raw of lines) {
    const isHeading = raw.startsWith("# ");
    const content = isHeading ? raw.slice(2) : raw;
    const activeFont = isHeading ? bold : font;
    const activeSize = isHeading ? fontSize + 4 : fontSize;
    const wrapped = wrapText(content, maxW, activeFont, activeSize);

    for (const wLine of wrapped) {
      if (y < margin + activeSize) {
        page = doc.addPage(size);
        y = size[1] - margin;
      }
      if (wLine.trim()) {
        page.drawText(wLine, {
          x: margin,
          y,
          size: activeSize,
          font: activeFont,
          color: rgb(0.09, 0.09, 0.11),
        });
      }
      y -= isHeading ? lineH * 1.25 : lineH;
    }
  }

  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}

export async function docxToPdfBytes(
  file: File
): Promise<{ bytes: Uint8Array; pageCount: number; previewText: string }> {
  const mammoth = await import("mammoth");
  const buffer = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer: buffer });
  const rawLines = res.value.split(/\r?\n/);
  const { bytes, pageCount } = await renderTextLinesToPdf(rawLines, {
    title: file.name,
  });
  return { bytes, pageCount, previewText: res.value };
}

export async function pptxToPdfBytes(
  file: File
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number.parseInt(a.match(/slide(\d+)\.xml/i)?.[1] ?? "0", 10);
      const nb = Number.parseInt(b.match(/slide(\d+)\.xml/i)?.[1] ?? "0", 10);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error("No slides found inside this PPTX file.");
  }

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const slideW = 960;
  const slideH = 540;

  for (let i = 0; i < slidePaths.length; i += 1) {
    const xml = await zip.files[slidePaths[i]].async("text");
    const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi))
      .map((m) =>
        m[1]
          .replaceAll("&amp;", "&")
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replaceAll("&quot;", '"')
          .replaceAll("&apos;", "'")
          .trim()
      )
      .filter(Boolean);

    const page = doc.addPage([slideW, slideH]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: slideW,
      height: slideH,
      color: rgb(0.98, 0.98, 0.99),
    });
    page.drawRectangle({
      x: 0,
      y: slideH - 8,
      width: slideW,
      height: 8,
      color: rgb(0.06, 0.73, 0.51),
    });

    page.drawText(`Slide ${i + 1}`, {
      x: slideW - 100,
      y: 22,
      size: 11,
      font,
      color: rgb(0.45, 0.45, 0.5),
    });

    let y = slideH - 72;
    texts.forEach((t, idx) => {
      const f = idx === 0 ? bold : font;
      const sz = idx === 0 ? 28 : 16;
      const wrapped = wrapText(t, slideW - 112, f, sz);
      for (const line of wrapped) {
        if (y < 52) return;
        page.drawText(line, {
          x: 56,
          y,
          size: sz,
          font: f,
          color: rgb(0.09, 0.09, 0.11),
        });
        y -= sz * 1.45;
      }
      y -= idx === 0 ? 18 : 6;
    });
  }

  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

export async function spreadsheetToPdfBytes(
  file: File
): Promise<{ bytes: Uint8Array; pageCount: number; rowCount: number }> {
  let rows: string[][];
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    rows = parseCsvRows(await file.text());
  } else {
    const { readSheet } = await import("read-excel-file/browser");
    const rawRows = await readSheet(file);
    rows = rawRows.map((row) =>
      row.map((cell) => (cell == null ? "" : String(cell)))
    );
  }

  if (rows.length === 0) {
    throw new Error("Spreadsheet contains no rows.");
  }

  const maxCols = Math.max(...rows.map((r) => r.length), 1);
  const landscape = maxCols > 5;
  const pageSize: [number, number] = landscape
    ? [PageSizes.A4[1], PageSizes.A4[0]]
    : [PageSizes.A4[0], PageSizes.A4[1]];
  const margin = 32;
  const availW = pageSize[0] - margin * 2;
  const colW = availW / maxCols;
  const rowH = 22;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage(pageSize);
  let y = pageSize[1] - margin - rowH;

  rows.forEach((row, rIdx) => {
    if (y < margin) {
      page = doc.addPage(pageSize);
      y = pageSize[1] - margin - rowH;
    }
    if (rIdx === 0) {
      page.drawRectangle({
        x: margin,
        y,
        width: availW,
        height: rowH,
        color: rgb(0.92, 0.96, 0.94),
      });
    } else if (rIdx % 2 === 0) {
      page.drawRectangle({
        x: margin,
        y,
        width: availW,
        height: rowH,
        color: rgb(0.97, 0.97, 0.98),
      });
    }
    for (let c = 0; c < maxCols; c += 1) {
      const text = sanitizeWinAnsi(row[c] ?? "").slice(0, Math.max(6, Math.floor(colW / 5)));
      page.drawText(text, {
        x: margin + c * colW + 4,
        y: y + 6,
        size: 8.5,
        font: rIdx === 0 ? bold : font,
        color: rgb(0.1, 0.1, 0.12),
      });
    }
    y -= rowH;
  });

  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount(), rowCount: rows.length };
}
