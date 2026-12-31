import type {
  PdfWorkerRequest,
  PdfWorkerResponse,
} from "@/workers/pdf.worker";
import type { MergePdfInput, MergePdfOutput } from "./merge";
import type { SplitPdfOptions, SplitPdfPart } from "./split";
import type { OrganizePdfOutput } from "./organize";
import type { RotatePdfOptions, RotatePdfOutput } from "./rotate";
import type { PageNumbersOptions, PageNumbersOutput } from "./page-numbers";
import type { PdfWatermarkOptions, PdfWatermarkOutput } from "./watermark";
import type {
  ImagesToPdfOptions,
  ImagesToPdfOutput,
  ImageToPdfItem,
} from "./jpg-to-pdf";
import type { PdfPageRef } from "./types";

let sharedWorker: Worker | null = null;
const pending = new Map<
  string,
  {
    resolve: (val: unknown) => void;
    reject: (err: Error) => void;
    onProgress?: (current: number, total: number) => void;
  }
>();

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  if (!sharedWorker) {
    try {
      sharedWorker = new Worker(
        new URL("../../workers/pdf.worker.ts", import.meta.url),
        { type: "module" }
      );
      sharedWorker.onmessage = (e: MessageEvent<PdfWorkerResponse>) => {
        const msg = e.data;
        const entry = pending.get(msg.id);
        if (!entry) return;
        if (msg.type === "progress") {
          entry.onProgress?.(msg.current, msg.total);
          return;
        }
        pending.delete(msg.id);
        if (msg.type === "error") {
          const err = new Error(msg.message);
          if (msg.name) err.name = msg.name;
          entry.reject(err);
        } else {
          entry.resolve(msg.payload);
        }
      };
      sharedWorker.onerror = (event) => {
        const err = new Error(event.message || "PDF worker crashed.");
        for (const [id, entry] of pending.entries()) {
          entry.reject(err);
          pending.delete(id);
        }
        sharedWorker?.terminate();
        sharedWorker = null;
      };
    } catch {
      return null;
    }
  }
  return sharedWorker;
}

export function resetPdfWorker(): void {
  if (sharedWorker) {
    sharedWorker.terminate();
    sharedWorker = null;
  }
  for (const [id, entry] of pending.entries()) {
    entry.reject(new DOMException("Operation cancelled.", "AbortError"));
    pending.delete(id);
  }
}

async function runInWorker<T>(
  request: PdfWorkerRequest,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    throw new DOMException("Operation cancelled.", "AbortError");
  }
  const worker = getWorker();
  if (!worker) {
    throw new Error("Web Worker unavailable in this browser.");
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      if (pending.has(request.id)) {
        resetPdfWorker();
      }
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    pending.set(request.id, {
      resolve: (val) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(val as T);
      },
      reject: (err) => {
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
      onProgress,
    });
    worker.postMessage(request);
  });
}

function nextId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export function runMergePdfs(
  inputs: MergePdfInput[],
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<MergePdfOutput> {
  return runInWorker<MergePdfOutput>(
    { id: nextId(), op: "merge", inputs },
    onProgress,
    signal
  );
}

export function runSplitPdf(
  bytes: Uint8Array,
  options: SplitPdfOptions,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<SplitPdfPart[]> {
  return runInWorker<SplitPdfPart[]>(
    { id: nextId(), op: "split", bytes, options },
    onProgress,
    signal
  );
}

export function runOrganizePdf(
  sourceBuffers: Uint8Array[],
  pages: PdfPageRef[],
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<OrganizePdfOutput> {
  return runInWorker<OrganizePdfOutput>(
    { id: nextId(), op: "organize", sourceBuffers, pages },
    onProgress,
    signal
  );
}

export function runRotatePdf(
  bytes: Uint8Array,
  options: RotatePdfOptions,
  signal?: AbortSignal
): Promise<RotatePdfOutput> {
  return runInWorker<RotatePdfOutput>(
    { id: nextId(), op: "rotate", bytes, options },
    undefined,
    signal
  );
}

export function runAddPageNumbers(
  bytes: Uint8Array,
  options: PageNumbersOptions,
  signal?: AbortSignal
): Promise<PageNumbersOutput> {
  return runInWorker<PageNumbersOutput>(
    { id: nextId(), op: "page-numbers", bytes, options },
    undefined,
    signal
  );
}

export function runAddPdfWatermark(
  bytes: Uint8Array,
  options: PdfWatermarkOptions,
  signal?: AbortSignal
): Promise<PdfWatermarkOutput> {
  return runInWorker<PdfWatermarkOutput>(
    { id: nextId(), op: "watermark", bytes, options },
    undefined,
    signal
  );
}

export function runImagesToPdf(
  items: ImageToPdfItem[],
  options: ImagesToPdfOptions,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<ImagesToPdfOutput> {
  return runInWorker<ImagesToPdfOutput>(
    { id: nextId(), op: "jpg-to-pdf", items, options },
    onProgress,
    signal
  );
}
