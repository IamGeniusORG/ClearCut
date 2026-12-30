import type {
  AnimatedGifSettings,
  ConvertFromJpgSettings,
  ConvertToJpgSettings,
  ToolOutputMime,
} from "@/types/studio";
import type {
  AnimatedGifInputFrame,
  ConvertWorkerResponse,
} from "@/workers/convert.worker";
import { isSvgFile } from "@/lib/media-utils";
import {
  convertBlobFromJpg,
  convertBlobToJpg,
} from "@/lib/image-ops/convert";

export interface ConvertOpResult {
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
  durationMs: number;
}

interface PendingConvert {
  onProgress?: (percent: number, stage: string) => void;
  resolve: (value: ConvertOpResult) => void;
  reject: (reason?: unknown) => void;
}

let sharedConvertWorker: Worker | null = null;
let convertWorkerUnavailable = false;
const pendingConverts = new Map<string, PendingConvert>();

function getConvertWorker(): Worker | null {
  if (
    convertWorkerUnavailable ||
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (sharedConvertWorker) return sharedConvertWorker;

  try {
    const worker = new Worker(
      new URL("../../workers/convert.worker.ts", import.meta.url),
      { type: "module" }
    );

    worker.addEventListener(
      "message",
      (event: MessageEvent<ConvertWorkerResponse>) => {
        const msg = event.data;
        const task = pendingConverts.get(msg.id);
        if (!task) return;

        if (msg.type === "progress") {
          task.onProgress?.(msg.percent, msg.stage);
          return;
        }

        pendingConverts.delete(msg.id);
        if (msg.type === "done") {
          task.resolve({
            blob: msg.blob,
            width: msg.width,
            height: msg.height,
            format: msg.format,
            metaLabel: msg.metaLabel,
            durationMs: msg.durationMs,
          });
        } else {
          task.reject(new Error(msg.message));
        }
      }
    );

    worker.addEventListener("error", () => {
      convertWorkerUnavailable = true;
      sharedConvertWorker = null;
      for (const [id, task] of pendingConverts.entries()) {
        pendingConverts.delete(id);
        task.reject(new Error("WORKER_FAILED"));
      }
    });

    sharedConvertWorker = worker;
    return worker;
  } catch {
    convertWorkerUnavailable = true;
    return null;
  }
}

export function cancelActiveConvertWorker(): void {
  if (sharedConvertWorker) {
    sharedConvertWorker.terminate();
    sharedConvertWorker = null;
  }
  for (const [id, task] of pendingConverts.entries()) {
    pendingConverts.delete(id);
    task.reject(new Error("Conversion cancelled."));
  }
}

async function runOnConvertWorker(
  payload: Record<string, unknown>,
  onProgress?: (percent: number, stage: string) => void
): Promise<ConvertOpResult | null> {
  const worker = getConvertWorker();
  if (!worker) return null;

  try {
    return await new Promise<ConvertOpResult>((resolve, reject) => {
      const id = crypto.randomUUID();
      pendingConverts.set(id, { onProgress, resolve, reject });
      worker.postMessage({ ...payload, id });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "WORKER_FAILED") {
      return null;
    }
    throw err;
  }
}

export async function runConvertToJpg(
  blob: Blob,
  name: string,
  settings: ConvertToJpgSettings
): Promise<ConvertOpResult> {
  // SVG rendering via createImageBitmap is unreliable in Safari Web Workers; run on main thread
  if (!isSvgFile({ type: blob.type, name })) {
    const workerRes = await runOnConvertWorker({
      type: "to-jpg",
      blob,
      name,
      settings,
    });
    if (workerRes) return workerRes;
  }

  const startedAt = performance.now();
  const res = await convertBlobToJpg(blob, name, settings);
  return { ...res, durationMs: performance.now() - startedAt };
}

export async function runConvertFromJpg(
  blob: Blob,
  settings: ConvertFromJpgSettings
): Promise<ConvertOpResult> {
  const workerRes = await runOnConvertWorker({
    type: "from-jpg",
    blob,
    settings,
  });
  if (workerRes) return workerRes;

  const startedAt = performance.now();
  const res = await convertBlobFromJpg(blob, settings);
  return { ...res, durationMs: performance.now() - startedAt };
}

export async function runCreateAnimatedGif(
  frames: AnimatedGifInputFrame[],
  settings: AnimatedGifSettings,
  onProgress?: (percent: number, stage: string) => void
): Promise<ConvertOpResult> {
  const workerRes = await runOnConvertWorker(
    {
      type: "create-animated-gif",
      frames,
      settings,
    },
    onProgress
  );
  if (workerRes) return workerRes;

  // Main-thread fallback if Worker/OffscreenCanvas unavailable
  const { encodeGifBlob } = await import("@/lib/image-ops/gif");
  const startedAt = performance.now();
  const { width, height, fit, matteColor, loopCount, colors } = settings;
  const composited = [];

  for (let i = 0; i < frames.length; i += 1) {
    const bitmap = await createImageBitmap(frames[i].blob, {
      imageOrientation: "from-image",
    });
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");
      ctx.fillStyle = matteColor || "#09090b";
      ctx.fillRect(0, 0, width, height);
      const scale =
        fit === "cover"
          ? Math.max(width / bitmap.width, height / bitmap.height)
          : Math.min(width / bitmap.width, height / bitmap.height);
      const drawW = bitmap.width * scale;
      const drawH = bitmap.height * scale;
      ctx.drawImage(
        bitmap,
        (width - drawW) / 2,
        (height - drawH) / 2,
        drawW,
        drawH
      );
      const imageData = ctx.getImageData(0, 0, width, height);
      composited.push({
        rgba: imageData.data,
        width,
        height,
        delayMs: Math.max(20, Math.round(frames[i].delayMs)),
        hasTransparency: false,
      });
    } finally {
      bitmap.close();
    }
    onProgress?.(
      Math.round(((i + 1) / frames.length) * 50),
      `Preparing frame ${i + 1}/${frames.length}`
    );
  }

  const gifBlob = encodeGifBlob({
    frames: composited,
    width,
    height,
    loopCount,
    colors,
    onProgress: (pct) =>
      onProgress?.(50 + Math.round(pct * 0.5), "Encoding animated GIF"),
  });

  return {
    blob: gifBlob,
    width,
    height,
    format: "image/gif",
    metaLabel: `${frames.length} frames`,
    durationMs: performance.now() - startedAt,
  };
}
