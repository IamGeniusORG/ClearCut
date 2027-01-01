import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { loadNodePdfJs } from "./drivers-node.js";
import { getCacheDir } from "./io.js";
import { CliError, EXIT_MISSING_PACK, EXIT_USAGE } from "./types.js";

const WEB_BASE = "https://clearcut-khaki.vercel.app";

interface NodeCanvasLike {
  width: number;
  height: number;
  toBuffer(mime: "image/png"): Buffer;
  toBuffer(mime: "image/jpeg", quality?: number): Buffer;
}

interface NodeCanvasContextLike {
  fillStyle: string;
  fillRect(x: number, y: number, w: number, h: number): void;
}

interface PdfCanvasFactory {
  create(width: number, height: number): { canvas: NodeCanvasLike; context: NodeCanvasContextLike };
  destroy(canvasAndContext: { canvas: NodeCanvasLike; context: NodeCanvasContextLike }): void;
}

interface PdfProxyLike {
  numPages: number;
  canvasFactory?: PdfCanvasFactory;
  getPage(n: number): Promise<{
    getViewport(opts: { scale: number }): { width: number; height: number };
    render(opts: { canvasContext: unknown; viewport: unknown; canvas: unknown }): { promise: Promise<void> };
    cleanup(): void;
  }>;
  destroy(): Promise<void>;
}

/**
 * Ensures `@napi-rs/canvas` is present (throws EXIT_MISSING_PACK with a clean browser
 * fallback URL if absent). Rendering itself uses `pdfjs-dist`'s own `doc.canvasFactory`
 * so `Path2D`, `ImageData`, `DOMMatrix`, and Skia surfaces always come from the exact
 * same `@napi-rs/canvas` instance — preventing cross-version `instanceof` errors and
 * native `0xC0000005` crashes on embedded-image / scanned PDFs.
 */
async function ensureNodeCanvas(toolLabel: string): Promise<void> {
  try {
    await import("@napi-rs/canvas");
  } catch {
    throw new CliError(
      `Optional raster engine "@napi-rs/canvas" is not installed (needed for "pdf ${toolLabel}"). Install it with: npm install @napi-rs/canvas — or use ${WEB_BASE}/pdf/${toolLabel}`,
      EXIT_MISSING_PACK
    );
  }
}

export interface RedactBox {
  page?: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function parseRedactBoxes(raw?: string): RedactBox[] {
  if (!raw || !raw.trim()) return [];
  const boxes: RedactBox[] = [];
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    let page: number | undefined;
    let coords = trimmed;
    const colon = trimmed.indexOf(":");
    if (colon > 0) {
      page = Number(trimmed.slice(0, colon));
      coords = trimmed.slice(colon + 1);
      if (!Number.isInteger(page) || page < 1) {
        throw new CliError(`Invalid page number in --boxes segment "${trimmed}".`, EXIT_USAGE);
      }
    }
    const nums = coords.split(",").map((s) => Number(s.trim()));
    if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n))) {
      throw new CliError(
        `Invalid --boxes segment "${trimmed}". Use "x,y,w,h" or "page:x,y,w,h" (0..1 fractions or PDF points).`,
        EXIT_USAGE
      );
    }
    boxes.push({ page, x: nums[0], y: nums[1], w: nums[2], h: nums[3] });
  }
  return boxes;
}

async function withSinglePdfProxy<T>(
  bytes: Uint8Array,
  fn: (doc: PdfProxyLike, factory: PdfCanvasFactory) => Promise<T>
): Promise<T> {
  const { pdfjs, cMapUrl, standardFontDataUrl, wasmUrl } = await loadNodePdfJs();
  const doc = (await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl,
    cMapPacked: true,
    standardFontDataUrl,
    wasmUrl,
    verbosity: 0,
  }).promise) as unknown as PdfProxyLike;
  try {
    if (!doc.canvasFactory) {
      throw new CliError(
        "pdfjs-dist did not expose canvasFactory in this Node environment.",
        EXIT_MISSING_PACK
      );
    }
    return await fn(doc, doc.canvasFactory);
  } finally {
    await doc.destroy();
  }
}

export async function opPdfToJpg(
  bytes: Uint8Array,
  opts: { dpi?: number; format?: "jpg" | "png"; quality?: number; maxPages?: number } = {}
): Promise<Array<{ pageNumber: number; bytes: Uint8Array; ext: string; width: number; height: number }>> {
  await ensureNodeCanvas("pdf-to-jpg");
  const dpi = Math.max(36, Math.min(300, opts.dpi ?? 150));
  const scale = dpi / 72;
  const maxPages = Math.max(1, Math.min(500, opts.maxPages ?? 50));
  const format = opts.format === "png" ? "png" : "jpg";
  const quality = Math.max(10, Math.min(100, Math.round(opts.quality ?? 88)));

  return withSinglePdfProxy(bytes, async (doc, factory) => {
    const count = Math.min(doc.numPages, maxPages);
    const out: Array<{ pageNumber: number; bytes: Uint8Array; ext: string; width: number; height: number }> = [];
    for (let i = 1; i <= count; i += 1) {
      const page = await doc.getPage(i);
      let canvasAndCtx: { canvas: NodeCanvasLike; context: NodeCanvasContextLike } | null = null;
      try {
        const vp = page.getViewport({ scale });
        const w = Math.max(1, Math.round(vp.width));
        const h = Math.max(1, Math.round(vp.height));
        canvasAndCtx = factory.create(w, h);
        canvasAndCtx.context.fillStyle = "#ffffff";
        canvasAndCtx.context.fillRect(0, 0, w, h);
        await page.render({
          canvasContext: canvasAndCtx.context,
          viewport: vp,
          canvas: canvasAndCtx.canvas,
        }).promise;
        const buf =
          format === "png"
            ? canvasAndCtx.canvas.toBuffer("image/png")
            : canvasAndCtx.canvas.toBuffer("image/jpeg", quality);
        out.push({ pageNumber: i, bytes: new Uint8Array(buf), ext: format, width: w, height: h });
      } finally {
        if (canvasAndCtx) factory.destroy(canvasAndCtx);
        page.cleanup();
      }
    }
    return out;
  });
}

export async function opPdfToPowerpoint(
  bytes: Uint8Array,
  opts: { dpi?: number; maxPages?: number } = {}
): Promise<{ bytes: Uint8Array; pages: number; warnings: string[] }> {
  const pages = await opPdfToJpg(bytes, {
    dpi: opts.dpi ?? 150,
    format: "jpg",
    quality: 86,
    maxPages: opts.maxPages ?? 50,
  });
  const pptxMod = await import("pptxgenjs");
  const PptxGenJS = (pptxMod.default ?? pptxMod) as unknown as new () => {
    layout: string;
    addSlide(): {
      addImage(opts: { data: string; x: number; y: number; w: number; h: number }): void;
    };
    write(opts: { outputType: "nodebuffer" }): Promise<Buffer>;
  };

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
  const slideW = 13.333;
  const slideH = 7.5;

  for (const p of pages) {
    const slide = pptx.addSlide();
    const imgRatio = p.width / p.height;
    const slideRatio = slideW / slideH;
    let w = slideW;
    let h = slideH;
    let x = 0;
    let y = 0;
    if (imgRatio > slideRatio) {
      w = slideW;
      h = slideW / imgRatio;
      y = (slideH - h) / 2;
    } else {
      h = slideH;
      w = slideH * imgRatio;
      x = (slideW - w) / 2;
    }
    const b64 = Buffer.from(p.bytes).toString("base64");
    slide.addImage({
      data: `data:image/jpeg;base64,${b64}`,
      x,
      y,
      w,
      h,
    });
  }

  const outBuf = await pptx.write({ outputType: "nodebuffer" });
  return {
    bytes: new Uint8Array(outBuf),
    pages: pages.length,
    warnings: [],
  };
}

export async function opPdfRedactRaster(
  bytes: Uint8Array,
  opts: { boxes?: string; dpi?: number; maxPages?: number } = {}
): Promise<{ bytes: Uint8Array; pages: number; warnings: string[] }> {
  const boxes = parseRedactBoxes(opts.boxes);
  if (boxes.length === 0) {
    throw new CliError(
      'Provide --boxes "x,y,w,h" or "page:x,y,w,h" (0..1 fractions or PDF points; separate multiple with ";").',
      EXIT_USAGE
    );
  }
  await ensureNodeCanvas("redact");
  const dpi = Math.max(72, Math.min(300, opts.dpi ?? 150));
  const scale = dpi / 72;
  const maxPages = Math.max(1, Math.min(200, opts.maxPages ?? 50));

  const rendered = await withSinglePdfProxy(bytes, async (doc, factory) => {
    const count = Math.min(doc.numPages, maxPages);
    const items: Array<{ png: Uint8Array; ptW: number; ptH: number }> = [];
    for (let i = 1; i <= count; i += 1) {
      const page = await doc.getPage(i);
      let canvasAndCtx: { canvas: NodeCanvasLike; context: NodeCanvasContextLike } | null = null;
      try {
        const vpPt = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale });
        const w = Math.max(1, Math.round(vp.width));
        const h = Math.max(1, Math.round(vp.height));
        canvasAndCtx = factory.create(w, h);
        canvasAndCtx.context.fillStyle = "#ffffff";
        canvasAndCtx.context.fillRect(0, 0, w, h);
        await page.render({
          canvasContext: canvasAndCtx.context,
          viewport: vp,
          canvas: canvasAndCtx.canvas,
        }).promise;

        canvasAndCtx.context.fillStyle = "#000000";
        for (const b of boxes) {
          if (b.page !== undefined && b.page !== i) continue;
          const isFraction =
            b.x >= 0 && b.x <= 1 && b.y >= 0 && b.y <= 1 && b.w > 0 && b.w <= 1 && b.h > 0 && b.h <= 1;
          const rx = isFraction ? b.x * w : b.x * scale;
          const ry = isFraction ? b.y * h : b.y * scale;
          const rw = isFraction ? b.w * w : b.w * scale;
          const rh = isFraction ? b.h * h : b.h * scale;
          canvasAndCtx.context.fillRect(rx, ry, rw, rh);
        }

        items.push({
          png: new Uint8Array(canvasAndCtx.canvas.toBuffer("image/png")),
          ptW: vpPt.width,
          ptH: vpPt.height,
        });
      } finally {
        if (canvasAndCtx) factory.destroy(canvasAndCtx);
        page.cleanup();
      }
    }
    return items;
  });

  const outDoc = await PDFDocument.create();
  for (const item of rendered) {
    const img = await outDoc.embedPng(item.png);
    const p = outDoc.addPage([item.ptW, item.ptH]);
    p.drawImage(img, { x: 0, y: 0, width: item.ptW, height: item.ptH });
  }
  return {
    bytes: await outDoc.save(),
    pages: rendered.length,
    warnings: ["Pages were permanently flattened to raster images to remove underlying text and vector objects."],
  };
}

export async function opOcrScannedPdf(
  bytes: Uint8Array,
  opts: { language: string; offline: boolean; dpi?: number; maxPages?: number }
): Promise<{ text: string; pages: number; warnings: string[] }> {
  const rendered = await opPdfToJpg(bytes, {
    dpi: opts.dpi ?? 150,
    format: "png",
    maxPages: opts.maxPages ?? 25,
  });

  const { createWorker } = await import("tesseract.js");
  const cachePath = join(getCacheDir(), "tessdata");
  mkdirSync(cachePath, { recursive: true });
  const worker = await createWorker(opts.language, undefined, { cachePath });
  try {
    const sections: string[] = [];
    for (const p of rendered) {
      const { data } = await worker.recognize(Buffer.from(p.bytes));
      sections.push(`## Page ${p.pageNumber}\n\n${data.text.trim()}`);
    }
    return {
      text: sections.join("\n\n---\n\n"),
      pages: rendered.length,
      warnings: [],
    };
  } finally {
    await worker.terminate();
  }
}
