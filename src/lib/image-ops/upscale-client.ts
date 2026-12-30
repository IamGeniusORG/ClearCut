import type { OutputFormat, UpscaleEngine, UpscaleScale } from "@/types/studio";
import type { UpscaleWorkerResponse } from "@/workers/upscale.worker";
import {
  getPreferredComputeDevice,
  isLikelyMobileDevice,
} from "@/lib/onnx-shared";
import {
  bicubicResizeRgba,
  computeUpscaleOutputSize,
} from "@/lib/image-ops/upscale";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveBlobFormat,
} from "@/lib/media-utils";

export interface UpscaleClientResult {
  blob: Blob;
  width: number;
  height: number;
  format: OutputFormat;
  usedEngine: "ai-webgpu" | "ai-wasm" | "bicubic-fallback";
  capped: boolean;
  fallbackReason?: string;
  durationMs: number;
}

let activeWorker: Worker | null = null;
const pendingTasks = new Map<
  string,
  {
    onProgress?: (percent: number, stage: string) => void;
    resolve: (res: UpscaleClientResult) => void;
    reject: (err: Error) => void;
  }
>();

function getUpscaleWorker(): Worker | null {
  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (activeWorker) return activeWorker;

  const worker = new Worker(
    new URL("../../workers/upscale.worker.ts", import.meta.url),
    { type: "module" }
  );

  worker.addEventListener(
    "message",
    (event: MessageEvent<UpscaleWorkerResponse>) => {
      const msg = event.data;
      const task = pendingTasks.get(msg.id);
      if (!task) return;

      if (msg.type === "progress") {
        task.onProgress?.(msg.percent, msg.stage);
        return;
      }

      pendingTasks.delete(msg.id);
      if (msg.type === "done") {
        task.resolve({
          blob: msg.blob,
          width: msg.width,
          height: msg.height,
          format: msg.format,
          usedEngine: msg.usedEngine,
          capped: msg.capped,
          durationMs: msg.durationMs,
        });
      } else {
        task.reject(new Error(msg.message));
      }
    }
  );

  worker.addEventListener("error", () => {
    activeWorker = null;
    for (const [id, task] of pendingTasks.entries()) {
      pendingTasks.delete(id);
      task.reject(new Error("Upscaler worker crashed."));
    }
  });

  activeWorker = worker;
  return worker;
}

export function cancelActiveUpscale(): void {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  for (const [id, task] of pendingTasks.entries()) {
    pendingTasks.delete(id);
    task.reject(new Error("Upscale cancelled."));
  }
}

async function runBicubicFallback(
  blob: Blob,
  scale: UpscaleScale,
  outputFormat: OutputFormat,
  quality: number,
  fallbackReason?: string
): Promise<UpscaleClientResult> {
  const startedAt = performance.now();
  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const target = computeUpscaleOutputSize(bitmap.width, bitmap.height, scale);
    const srcCanvas = createWorkCanvas(bitmap.width, bitmap.height);
    const srcCtx = srcCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!srcCtx) throw new Error("Canvas 2D context unavailable.");
    srcCtx.drawImage(bitmap, 0, 0);
    const srcData = srcCtx.getImageData(0, 0, bitmap.width, bitmap.height).data;

    const scaled = bicubicResizeRgba(
      srcData,
      bitmap.width,
      bitmap.height,
      target.width,
      target.height
    );

    const outCanvas = createWorkCanvas(target.width, target.height);
    const outCtx = outCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!outCtx) throw new Error("Canvas 2D context unavailable.");
    outCtx.putImageData(
      new ImageData(new Uint8ClampedArray(scaled), target.width, target.height),
      0,
      0
    );

    const encoded = await encodeCanvasToBlob(outCanvas, outputFormat, quality);
    return {
      blob: encoded,
      width: target.width,
      height: target.height,
      format: resolveBlobFormat(encoded, outputFormat),
      usedEngine: "bicubic-fallback",
      capped: target.capped,
      fallbackReason,
      durationMs: performance.now() - startedAt,
    };
  } finally {
    bitmap.close();
  }
}

export async function runUpscaleImage(
  blob: Blob,
  scale: UpscaleScale,
  engine: UpscaleEngine,
  outputFormat: OutputFormat,
  quality: number,
  onProgress?: (percent: number, stage: string) => void
): Promise<UpscaleClientResult> {
  if (engine === "fast") {
    onProgress?.(60, "Scaling with Catmull-Rom bicubic");
    return runBicubicFallback(blob, scale, outputFormat, quality);
  }

  const worker = getUpscaleWorker();
  if (!worker) {
    return runBicubicFallback(
      blob,
      scale,
      outputFormat,
      quality,
      "Web Workers or OffscreenCanvas unavailable — used instant bicubic fallback."
    );
  }

  try {
    return await new Promise<UpscaleClientResult>((resolve, reject) => {
      const id = crypto.randomUUID();
      pendingTasks.set(id, { onProgress, resolve, reject });
      worker.postMessage({
        id,
        blob,
        scale,
        device: getPreferredComputeDevice(),
        outputFormat,
        quality,
        tileSize: isLikelyMobileDevice() ? 128 : 192,
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI upscale unavailable.";
    if (msg === "Upscale cancelled.") throw err;
    console.warn("[ClearCut Upscale] Falling back to bicubic:", msg);
    onProgress?.(70, "Falling back to bicubic upscale");
    return runBicubicFallback(
      blob,
      scale,
      outputFormat,
      quality,
      "AI upscaler is unavailable on this device — used high-quality bicubic scaling instead."
    );
  }
}
