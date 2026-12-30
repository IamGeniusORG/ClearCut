import type {
  DeblendTone,
  InpaintMode,
  MaskAction,
  OutputFormat,
} from "@/types/studio";
import type { InpaintWorkerResponse } from "@/workers/inpaint.worker";
import { getPreferredComputeDevice } from "@/lib/onnx-shared";
import {
  countMaskedPixels,
  inpaintRgba,
  rasterizeMaskActions,
} from "@/lib/image-ops/inpaint";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveBlobFormat,
} from "@/lib/media-utils";

export interface InpaintClientParams {
  blob: Blob;
  actions: MaskAction[];
  expandPx: number;
  mode: InpaintMode;
  deblendTone: DeblendTone;
  deblendOpacity: number;
  outputFormat: OutputFormat;
  quality: number;
  onProgress?: (percent: number, stage: string) => void;
}

export interface InpaintClientResult {
  blob: Blob;
  width: number;
  height: number;
  format: OutputFormat;
  maskedPixels: number;
  usedEngine: "ai-wasm" | "smart" | "heal" | "deblend";
  fallbackReason?: string;
  durationMs: number;
}

let activeWorker: Worker | null = null;
const pending = new Map<
  string,
  {
    onProgress?: (percent: number, stage: string) => void;
    resolve: (res: InpaintClientResult) => void;
    reject: (err: Error) => void;
  }
>();

function getInpaintWorker(): Worker | null {
  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (activeWorker) return activeWorker;

  try {
    const worker = new Worker(
      new URL("../../workers/inpaint.worker.ts", import.meta.url),
      { type: "module" }
    );

    worker.addEventListener(
      "message",
      (event: MessageEvent<InpaintWorkerResponse>) => {
        const msg = event.data;
        const task = pending.get(msg.id);
        if (!task) return;

        if (msg.type === "progress") {
          task.onProgress?.(msg.percent, msg.stage);
          return;
        }

        pending.delete(msg.id);
        if (msg.type === "done") {
          task.resolve({
            blob: msg.blob,
            width: msg.width,
            height: msg.height,
            format: msg.format,
            maskedPixels: msg.maskedPixels,
            usedEngine: msg.usedEngine,
            fallbackReason: msg.fallbackReason,
            durationMs: msg.durationMs,
          });
        } else {
          task.reject(new Error(msg.message));
        }
      }
    );

    worker.addEventListener("error", () => {
      activeWorker = null;
      for (const [id, task] of pending.entries()) {
        pending.delete(id);
        task.reject(new Error("WORKER_FAILED"));
      }
    });

    activeWorker = worker;
    return worker;
  } catch {
    return null;
  }
}

export function cancelActiveInpaint(): void {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  for (const [id, task] of pending.entries()) {
    pending.delete(id);
    task.reject(new Error("Processing cancelled."));
  }
}

async function runOnMainThread(
  params: InpaintClientParams,
  fallbackReason?: string
): Promise<InpaintClientResult> {
  const startedAt = performance.now();
  const bitmap = await createImageBitmap(params.blob, {
    imageOrientation: "from-image",
  });
  try {
    const width = bitmap.width;
    const height = bitmap.height;
    const canvas = createWorkCanvas(width, height);
    const ctx = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.drawImage(bitmap, 0, 0);

    const imgData = ctx.getImageData(0, 0, width, height);
    const mask = rasterizeMaskActions(
      width,
      height,
      params.actions,
      params.expandPx
    );
    const maskedPixels = countMaskedPixels(mask);
    if (maskedPixels === 0) {
      throw new Error("Brush or draw a box over the region to remove first.");
    }

    const effectiveMode = params.mode === "ai" ? "smart" : params.mode;
    const cleaned = inpaintRgba({
      rgba: imgData.data,
      width,
      height,
      mask,
      mode: effectiveMode,
      deblendTone: params.deblendTone,
      deblendOpacity: params.deblendOpacity,
      onProgress: params.onProgress,
    });

    const outCanvas = createWorkCanvas(width, height);
    const outCtx = outCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!outCtx) throw new Error("Canvas 2D context unavailable.");

    if (params.outputFormat === "image/jpeg") {
      outCtx.fillStyle = "#ffffff";
      outCtx.fillRect(0, 0, width, height);
    }

    outCtx.putImageData(
      new ImageData(new Uint8ClampedArray(cleaned), width, height),
      0,
      0
    );

    const encoded = await encodeCanvasToBlob(
      outCanvas,
      params.outputFormat,
      params.quality
    );
    return {
      blob: encoded,
      width,
      height,
      format: resolveBlobFormat(encoded, params.outputFormat),
      maskedPixels,
      usedEngine: effectiveMode,
      fallbackReason:
        fallbackReason ??
        (params.mode === "ai"
          ? "Web Worker unavailable — used instant boundary inpaint fallback."
          : undefined),
      durationMs: performance.now() - startedAt,
    };
  } finally {
    bitmap.close();
  }
}

export async function runInpaintImage(
  params: InpaintClientParams
): Promise<InpaintClientResult> {
  const worker = getInpaintWorker();
  if (!worker) return runOnMainThread(params);

  try {
    return await new Promise<InpaintClientResult>((resolve, reject) => {
      const id = crypto.randomUUID();
      pending.set(id, { onProgress: params.onProgress, resolve, reject });
      worker.postMessage({
        id,
        blob: params.blob,
        actions: params.actions,
        expandPx: params.expandPx,
        mode: params.mode,
        device: getPreferredComputeDevice(),
        deblendTone: params.deblendTone,
        deblendOpacity: params.deblendOpacity,
        outputFormat: params.outputFormat,
        quality: params.quality,
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "WORKER_FAILED") {
      return runOnMainThread(
        params,
        params.mode === "ai"
          ? "AI worker failed — used instant boundary inpaint fallback."
          : undefined
      );
    }
    throw err;
  }
}
