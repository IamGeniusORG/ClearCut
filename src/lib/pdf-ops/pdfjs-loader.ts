import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

function ensurePromiseWithResolvers(): void {
  if (typeof Promise.withResolvers === "function") return;
  // Polyfill for Safari 17.0–17.3 where pdfjs-dist v5 requires Promise.withResolvers
  Promise.withResolvers = function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

/**
 * Dynamically imports pdfjs-dist strictly on the client using the self-hosted
 * same-origin worker (`/pdf.worker.min.mjs`) synced via `scripts/copy-pdf-worker.mjs`.
 */
export async function loadPdfJs(): Promise<typeof import("pdfjs-dist")> {
  if (typeof window === "undefined") {
    throw new Error("pdfjs-dist can only be loaded in a browser context.");
  }
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      ensurePromiseWithResolvers();
      const pdfjs = await import("pdfjs-dist");
      if (pdfjs.GlobalWorkerOptions.workerSrc !== "/pdf.worker.min.mjs") {
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      }
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

export interface OpenPdfResult {
  doc: PDFDocumentProxy;
  destroy: () => Promise<void>;
}

/**
 * Opens a PDF document from bytes. Note: pdfjs transfers the underlying buffer
 * to its worker, so we always pass a copy (`bytes.slice()`) to keep caller state safe.
 */
export async function openPdfDocument(
  bytes: Uint8Array | ArrayBuffer,
  password?: string
): Promise<OpenPdfResult> {
  const pdfjs = await loadPdfJs();
  const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const copy = new Uint8Array(raw.byteLength);
  copy.set(raw);

  const loadingTask = pdfjs.getDocument({
    data: copy,
    password: password || undefined,
    isEvalSupported: false,
    useSystemFonts: true,
  });

  const doc = await loadingTask.promise;
  return {
    doc,
    destroy: async () => {
      try {
        await doc.destroy();
      } catch {
        // Ignore teardown errors when switching files quickly
      }
    },
  };
}

export async function getPdfPageCount(
  bytes: Uint8Array | ArrayBuffer,
  password?: string
): Promise<number> {
  const opened = await openPdfDocument(bytes, password);
  try {
    return opened.doc.numPages;
  } finally {
    await opened.destroy();
  }
}

export const MAX_RENDER_SIDE_PX = 4096;

export function clampRenderScale(
  baseWidth: number,
  baseHeight: number,
  desiredScale: number,
  maxSidePx = MAX_RENDER_SIDE_PX
): number {
  const longest = Math.max(baseWidth, baseHeight, 1);
  if (longest * desiredScale <= maxSidePx) return desiredScale;
  return maxSidePx / longest;
}

export async function renderPdfPageToCanvas(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0
): Promise<{ width: number; height: number; cancelled: boolean }> {
  const rotation = ((page.rotate || 0) + extraRotation + 360) % 360;
  const baseViewport = page.getViewport({ scale: 1, rotation });
  const safeScale = clampRenderScale(
    baseViewport.width,
    baseViewport.height,
    scale
  );
  const viewport = page.getViewport({ scale: safeScale, rotation });

  const width = Math.max(1, Math.round(viewport.width));
  const height = Math.max(1, Math.round(viewport.height));
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const task = page.render({
    canvas,
    viewport,
  });

  try {
    await task.promise;
    return { width, height, cancelled: false };
  } catch (err) {
    if (err instanceof Error && err.name === "RenderingCancelledException") {
      return { width, height, cancelled: true };
    }
    throw err;
  }
}

export async function renderPdfPageThumbnail(
  doc: PDFDocumentProxy,
  pageNumber1Based: number,
  maxWidthPx = 320,
  extraRotation = 0
): Promise<{ blob: Blob; width: number; height: number }> {
  const page = await doc.getPage(pageNumber1Based);
  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, Math.max(0.15, maxWidthPx / Math.max(baseViewport.width, 1)));
    const canvas = document.createElement("canvas");
    const rendered = await renderPdfPageToCanvas(page, canvas, scale, extraRotation);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Thumbnail encode failed."))),
        "image/jpeg",
        0.78
      );
    });
    canvas.width = 0;
    canvas.height = 0;
    return { blob, width: rendered.width, height: rendered.height };
  } finally {
    page.cleanup();
  }
}
