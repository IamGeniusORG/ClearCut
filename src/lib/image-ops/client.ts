import type {
  CompressSettings,
  ResizeSettings,
  RotateSettings,
  ToolOutputMime,
  WatermarkSettings,
} from "@/types/studio";
import type { ImageOpsWorkerResponse } from "@/workers/image-ops.worker";
import { rotateImageBlob } from "@/lib/image-ops/rotate";
import { resizeImageBlob } from "@/lib/image-ops/resize";
import { watermarkImageBlob } from "@/lib/image-ops/watermark";
import { compressImageBlob } from "@/lib/image-ops/compress";
import { isSvgFile } from "@/lib/media-utils";

export interface ImageOpResult {
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
  skipped?: boolean;
  durationMs: number;
}

interface PendingOp {
  resolve: (value: ImageOpResult) => void;
  reject: (reason?: unknown) => void;
}

let sharedOpsWorker: Worker | null = null;
let opsWorkerUnavailable = false;
const pendingOps = new Map<string, PendingOp>();

function getOpsWorker(): Worker | null {
  if (
    opsWorkerUnavailable ||
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (sharedOpsWorker) return sharedOpsWorker;

  try {
    const worker = new Worker(
      new URL("../../workers/image-ops.worker.ts", import.meta.url),
      { type: "module" }
    );

    worker.addEventListener(
      "message",
      (event: MessageEvent<ImageOpsWorkerResponse>) => {
        const msg = event.data;
        const task = pendingOps.get(msg.id);
        if (!task) return;
        pendingOps.delete(msg.id);
        if (msg.type === "done") {
          task.resolve({
            blob: msg.blob,
            width: msg.width,
            height: msg.height,
            format: msg.format,
            metaLabel: msg.metaLabel,
            skipped: msg.skipped,
            durationMs: msg.durationMs,
          });
        } else {
          task.reject(new Error(msg.message));
        }
      }
    );

    worker.addEventListener("error", () => {
      opsWorkerUnavailable = true;
      sharedOpsWorker = null;
      for (const [id, task] of pendingOps.entries()) {
        pendingOps.delete(id);
        task.reject(new Error("WORKER_FAILED"));
      }
    });

    sharedOpsWorker = worker;
    return worker;
  } catch {
    opsWorkerUnavailable = true;
    return null;
  }
}

async function dispatchToWorker(payload: Record<string, unknown>): Promise<ImageOpResult | null> {
  const worker = getOpsWorker();
  if (!worker) return null;

  try {
    return await new Promise<ImageOpResult>((resolve, reject) => {
      const id = crypto.randomUUID();
      pendingOps.set(id, { resolve, reject });
      worker.postMessage({ ...payload, id });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "WORKER_FAILED") {
      return null;
    }
    throw err;
  }
}

export async function runRotate(
  blob: Blob,
  settings: RotateSettings
): Promise<ImageOpResult> {
  const workerRes = await dispatchToWorker({
    type: "rotate",
    blob,
    settings,
  });
  if (workerRes) return workerRes;

  const startedAt = performance.now();
  const res = await rotateImageBlob(blob, settings);
  return { ...res, durationMs: performance.now() - startedAt };
}

export async function runResize(
  blob: Blob,
  name: string,
  settings: ResizeSettings
): Promise<ImageOpResult> {
  // SVG text rewrite is already microsecond-fast and worker-safe; run directly in worker or fallback
  const workerRes = await dispatchToWorker({
    type: "resize",
    blob,
    name,
    settings,
  });
  if (workerRes) return workerRes;

  const startedAt = performance.now();
  const res = await resizeImageBlob(blob, name, settings);
  return { ...res, durationMs: performance.now() - startedAt };
}

export async function runWatermark(
  blob: Blob,
  settings: WatermarkSettings,
  logoBlob?: Blob | null
): Promise<ImageOpResult> {
  // Keep SVG logo overlays on main thread if logo is SVG (Safari worker SVG decoding caveat)
  const logoIsSvg = logoBlob ? isSvgFile(logoBlob) : false;
  if (!logoIsSvg) {
    const workerRes = await dispatchToWorker({
      type: "watermark",
      blob,
      settings,
      logoBlob: logoBlob ?? null,
    });
    if (workerRes) return workerRes;
  }

  const startedAt = performance.now();
  const res = await watermarkImageBlob(blob, settings, logoBlob);
  return { ...res, durationMs: performance.now() - startedAt };
}

export async function runCompress(
  blob: Blob,
  name: string,
  settings: CompressSettings
): Promise<ImageOpResult> {
  const workerRes = await dispatchToWorker({
    type: "compress",
    blob,
    name,
    settings,
  });
  if (workerRes) return workerRes;

  const startedAt = performance.now();
  const res = await compressImageBlob(blob, name, settings);
  return { ...res, durationMs: performance.now() - startedAt };
}
