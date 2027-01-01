import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { validateOptInEndpointUrl } from "../../core/dist/index.js";
import { loadNodePdfJs } from "./drivers-node.js";
import { getCacheDir } from "./io.js";
import { CliError, EXIT_MISSING_PACK, EXIT_USAGE } from "./types.js";

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "your", "have", "are",
  "was", "were", "will", "would", "could", "should", "been", "being", "about",
  "into", "than", "then", "them", "they", "their", "there", "here", "what",
  "when", "where", "which", "while", "also", "more", "some", "such", "only",
  "very", "just", "over", "after", "before", "under", "between", "through",
]);

export interface ExtractedPage {
  pageNumber: number;
  lines: string[];
  text: string;
}

export async function extractPdfPages(
  bytes: Uint8Array,
  password?: string
): Promise<ExtractedPage[]> {
  const { pdfjs, cMapUrl, standardFontDataUrl, wasmUrl } = await loadNodePdfJs();
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    password,
    cMapUrl,
    cMapPacked: true,
    standardFontDataUrl,
    wasmUrl,
    verbosity: 0,
  }).promise;
  try {
    const pages: ExtractedPage[] = [];
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      try {
        const content = await page.getTextContent();
        const rows = new Map<number, string[]>();
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const y = Math.round(item.transform[5] / 4) * 4;
          const list = rows.get(y) ?? [];
          list.push(item.str);
          rows.set(y, list);
        }
        const lines = Array.from(rows.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([, parts]) => parts.join(" ").replace(/\s+/g, " ").trim())
          .filter(Boolean);
        pages.push({ pageNumber: i, lines, text: lines.join("\n") });
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await doc.destroy();
  }
}

export function pagesToMarkdown(pages: ExtractedPage[]): string {
  return pages
    .map((p) => `## Page ${p.pageNumber}\n\n${p.lines.join("\n\n") || "_(no extractable text)_"}`)
    .join("\n\n---\n\n");
}

export async function opPdfToWord(bytes: Uint8Array): Promise<{ bytes: Uint8Array; pages: number }> {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");
  const pages = await extractPdfPages(bytes);
  const children: InstanceType<typeof Paragraph>[] = [];
  for (const p of pages) {
    children.push(
      new Paragraph({
        text: `Page ${p.pageNumber}`,
        heading: HeadingLevel.HEADING_2,
      })
    );
    for (const line of p.lines) {
      children.push(new Paragraph({ children: [new TextRun(line)] }));
    }
  }
  const doc = new Document({ sections: [{ children }] });
  const buf = await Packer.toBuffer(doc);
  return { bytes: new Uint8Array(buf), pages: pages.length };
}

function escapeCsvCell(cell: string): string {
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export async function opPdfToExcel(
  bytes: Uint8Array,
  format: "xlsx" | "csv"
): Promise<{ bytes: Uint8Array; rows: number; pages: number }> {
  const pages = await extractPdfPages(bytes);
  const rows: string[][] = [];
  for (const p of pages) {
    for (const line of p.lines) {
      const cols = line.split(/\s{2,}|\t+/).map((c) => c.trim()).filter(Boolean);
      rows.push(cols.length > 1 ? cols : [line]);
    }
  }
  if (format === "csv") {
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    return { bytes: new TextEncoder().encode(csv), rows: rows.length, pages: pages.length };
  }
  const { default: writeXlsxFile } = await import("write-excel-file/universal");
  const sheetData = rows.map((r) => r.map((v) => ({ value: v })));
  const safeSheet = sheetData.length > 0 ? sheetData : [[{ value: "" }]];
  const ab = await writeXlsxFile(safeSheet).toArrayBuffer();
  return { bytes: new Uint8Array(ab), rows: rows.length, pages: pages.length };
}

async function renderTextLinesToPdf(
  lines: string[],
  opts?: { landscape?: boolean }
): Promise<{ bytes: Uint8Array; pages: number }> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageSize: [number, number] = opts?.landscape ? [841.89, 595.28] : [595.28, 841.89];
  const margin = 44;
  const fontSize = 10.5;
  const lineHeight = 14.5;
  const maxWidth = pageSize[0] - margin * 2;
  let page = doc.addPage(pageSize);
  let y = pageSize[1] - margin;

  const wrap = (text: string): string[] => {
    const clean = text.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [""];
    const out: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(next, fontSize) <= maxWidth) {
        cur = next;
      } else {
        if (cur) out.push(cur);
        cur = w;
      }
    }
    if (cur) out.push(cur);
    return out;
  };

  for (const raw of lines) {
    for (const line of wrap(raw)) {
      if (y < margin) {
        page = doc.addPage(pageSize);
        y = pageSize[1] - margin;
      }
      if (line) {
        page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
      }
      y -= lineHeight;
    }
  }
  return { bytes: await doc.save(), pages: doc.getPageCount() };
}

export async function opWordToPdf(bytes: Uint8Array): Promise<{ bytes: Uint8Array; pages: number }> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  return renderTextLinesToPdf(value.split(/\r?\n/));
}

export async function opPptToPdf(bytes: Uint8Array): Promise<{ bytes: Uint8Array; pages: number }> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);
  const slideNames = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)/i)?.[1] ?? 0);
      return na - nb;
    });
  const lines: string[] = [];
  for (let i = 0; i < slideNames.length; i += 1) {
    const xml = await zip.files[slideNames[i]].async("string");
    const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
      m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    );
    lines.push(`--- Slide ${i + 1} ---`, ...texts, "");
  }
  return renderTextLinesToPdf(lines.length ? lines : ["(No slide text extracted.)"]);
}

export async function opExcelToPdf(
  bytes: Uint8Array,
  isCsv: boolean
): Promise<{ bytes: Uint8Array; pages: number }> {
  if (isCsv) {
    const text = new TextDecoder().decode(bytes);
    const lines = text.split(/\r?\n/).filter(Boolean);
    return renderTextLinesToPdf(lines, { landscape: true });
  }
  const { readSheet } = await import("read-excel-file/node");
  const sheet = await readSheet(Buffer.from(bytes));
  const lines = sheet.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? "" : String(cell))).join(" | ")
  );
  return renderTextLinesToPdf(lines.length ? lines : ["(Empty sheet)"], { landscape: true });
}

export function summarizeLocally(text: string, maxSentences = 5): { md: string; words: number } {
  const clean = text.replace(/\s+/g, " ").trim();
  const words = clean.split(" ").filter(Boolean);
  if (!clean) return { md: "# Summary\n\n_(No extractable text found.)_\n", words: 0 };

  const freq = new Map<string, number>();
  for (const raw of words) {
    const w = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (w.length < 4 || STOP_WORDS.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const keywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 420);
  const chosen =
    sentences.length <= maxSentences
      ? sentences.length
        ? sentences
        : [clean.slice(0, 320)]
      : sentences
          .map((s, idx) => {
            const toks = s.toLowerCase().split(/\W+/).filter((t) => t.length >= 4 && !STOP_WORDS.has(t));
            const score = toks.reduce((sum, t) => sum + (freq.get(t) ?? 0), 0) / Math.max(Math.sqrt(toks.length), 1);
            return { s, idx, score: score * (idx < 3 ? 1.15 : 1) };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, maxSentences)
          .sort((a, b) => a.idx - b.idx)
          .map((x) => x.s);

  const md = [
    "# Summary",
    "",
    ...chosen.map((s) => `- ${s}`),
    "",
    keywords.length ? `**Keywords:** ${keywords.join(", ")}` : "",
    `**Words:** ${words.length}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { md, words: words.length };
}

export async function callOptInLlm(params: {
  endpointUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userText: string;
  offline: boolean;
}): Promise<string> {
  if (params.offline) {
    throw new CliError("External API calls are blocked by --offline.", EXIT_USAGE);
  }
  const base = validateOptInEndpointUrl(params.endpointUrl);
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: params.model.trim() || "gpt-4o-mini",
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userText.slice(0, 24000) },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    throw new CliError(`API returned HTTP ${res.status}. Check endpoint URL and API key.`, 1);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}

export async function opOcrImageOrPdf(
  inputPath: string,
  opts: { language: string; offline: boolean; dpi?: number; maxPages?: number }
): Promise<{ text: string; pages?: number; warnings: string[] }> {
  if (opts.offline) {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const cached = path.join(getCacheDir(), "tessdata", `${opts.language}.traineddata`);
    const cachedGz = `${cached}.gz`;
    if (!fs.existsSync(cached) && !fs.existsSync(cachedGz)) {
      throw new CliError(
        `OCR language "${opts.language}" is not cached locally and --offline is set.`,
        EXIT_MISSING_PACK
      );
    }
  }
  if (inputPath.toLowerCase().endsWith(".pdf")) {
    const { readFileSync } = await import("node:fs");
    const { opOcrScannedPdf } = await import("./pdf-raster-ops.js");
    return opOcrScannedPdf(new Uint8Array(readFileSync(inputPath)), {
      language: opts.language,
      offline: opts.offline,
      dpi: opts.dpi,
      maxPages: opts.maxPages,
    });
  }
  const { createWorker } = await import("tesseract.js");
  const { mkdirSync } = await import("node:fs");
  const { join } = await import("node:path");
  const cachePath = join(getCacheDir(), "tessdata");
  mkdirSync(cachePath, { recursive: true });
  const worker = await createWorker(opts.language, undefined, { cachePath });
  try {
    const { data } = await worker.recognize(inputPath);
    return {
      text: data.text.trim(),
      warnings: [],
    };
  } finally {
    await worker.terminate();
  }
}
