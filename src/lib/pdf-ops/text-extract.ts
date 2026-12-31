import { openPdfDocument } from "./pdfjs-loader";

export interface ExtractedLine {
  text: string;
  y: number;
  fontSize: number;
  cells: Array<{ text: string; x: number }>;
}

export interface ExtractedPageText {
  pageNumber: number;
  lines: ExtractedLine[];
  plainText: string;
}

/**
 * Shared pdfjs text-extraction utility used by PDF→Markdown, Compare PDF,
 * PDF→Word, PDF→Excel, AI Summarizer, and Translate PDF.
 */
export async function extractPdfTextPages(
  bytes: Uint8Array,
  password?: string,
  maxPages?: number
): Promise<ExtractedPageText[]> {
  const opened = await openPdfDocument(bytes, password);
  const pages: ExtractedPageText[] = [];

  try {
    const limit = maxPages
      ? Math.min(opened.doc.numPages, maxPages)
      : opened.doc.numPages;

    for (let pageNum = 1; pageNum <= limit; pageNum += 1) {
      const page = await opened.doc.getPage(pageNum);
      try {
        const tc = await page.getTextContent();
        const buckets = new Map<
          number,
          Array<{ text: string; x: number; fontSize: number }>
        >();

        for (const rawItem of tc.items) {
          if (!("str" in rawItem)) continue;
          const str = rawItem.str;
          if (!str || !str.trim()) continue;
          const tx = rawItem.transform;
          const x = tx[4];
          const y = tx[5];
          const fontSize = Math.max(
            6,
            Math.hypot(tx[0], tx[1]) || Math.abs(rawItem.height) || 12
          );
          const rowKey = Math.round(y / 4) * 4;
          const list = buckets.get(rowKey) ?? [];
          list.push({ text: str.trim(), x, fontSize });
          buckets.set(rowKey, list);
        }

        const lines: ExtractedLine[] = Array.from(buckets.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([y, items]) => {
            items.sort((a, b) => a.x - b.x);
            const maxFont = Math.max(...items.map((i) => i.fontSize));
            const joined = items.map((i) => i.text).join(" ").replace(/\s+/g, " ").trim();
            return {
              text: joined,
              y,
              fontSize: maxFont,
              cells: items.map((i) => ({ text: i.text, x: i.x })),
            };
          })
          .filter((l) => l.text.length > 0);

        pages.push({
          pageNumber: pageNum,
          lines,
          plainText: lines.map((l) => l.text).join("\n"),
        });
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await opened.destroy();
  }
}

export function extractedPagesToMarkdown(pages: ExtractedPageText[]): string {
  const allFonts = pages.flatMap((p) => p.lines.map((l) => l.fontSize));
  const sorted = [...allFonts].sort((a, b) => a - b);
  const bodySize = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 12;

  const sections: string[] = [];
  for (const page of pages) {
    const out: string[] = [`<!-- Page ${page.pageNumber} -->`];
    for (const line of page.lines) {
      if (line.fontSize >= bodySize * 1.55) {
        out.push(`\n# ${line.text}\n`);
      } else if (line.fontSize >= bodySize * 1.25) {
        out.push(`\n## ${line.text}\n`);
      } else if (/^([•●▪◦\-*])\s+/.test(line.text)) {
        out.push(`- ${line.text.replace(/^([•●▪◦\-*])\s+/, "")}`);
      } else {
        out.push(line.text);
      }
    }
    sections.push(out.join("\n").replace(/\n{3,}/g, "\n\n").trim());
  }
  return sections.join("\n\n---\n\n");
}
