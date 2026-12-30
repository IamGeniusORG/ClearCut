import type { DetectedFaceRaw } from "@/lib/image-ops/blur-face";
import type { FaceDetectWorkerResponse } from "@/workers/face-detect.worker";
import { getPreferredComputeDevice } from "@/lib/onnx-shared";

export interface FaceDetectResult {
  faces: DetectedFaceRaw[];
  natW: number;
  natH: number;
  durationMs: number;
}

let sharedFaceWorker: Worker | null = null;
const pending = new Map<
  string,
  {
    onProgress?: (stage: string) => void;
    resolve: (res: FaceDetectResult) => void;
    reject: (err: Error) => void;
  }
>();

function getFaceWorker(): Worker | null {
  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return null;
  }
  if (sharedFaceWorker) return sharedFaceWorker;

  const worker = new Worker(
    new URL("../../workers/face-detect.worker.ts", import.meta.url),
    { type: "module" }
  );

  worker.addEventListener(
    "message",
    (event: MessageEvent<FaceDetectWorkerResponse>) => {
      const msg = event.data;
      const task = pending.get(msg.id);
      if (!task) return;

      if (msg.type === "progress") {
        task.onProgress?.(msg.stage);
        return;
      }

      pending.delete(msg.id);
      if (msg.type === "done") {
        task.resolve({
          faces: msg.faces,
          natW: msg.natW,
          natH: msg.natH,
          durationMs: msg.durationMs,
        });
      } else {
        task.reject(new Error(msg.message));
      }
    }
  );

  worker.addEventListener("error", () => {
    sharedFaceWorker = null;
    for (const [id, task] of pending.entries()) {
      pending.delete(id);
      task.reject(new Error("Face detection worker unavailable."));
    }
  });

  sharedFaceWorker = worker;
  return worker;
}

export function disposeFaceWorker(): void {
  if (sharedFaceWorker) {
    sharedFaceWorker.terminate();
    sharedFaceWorker = null;
  }
  for (const [id, task] of pending.entries()) {
    pending.delete(id);
    task.reject(new Error("Face detection cancelled."));
  }
}

export async function detectFacesInBlob(
  blob: Blob,
  onProgress?: (stage: string) => void
): Promise<FaceDetectResult> {
  const worker = getFaceWorker();
  if (!worker) {
    throw new Error(
      "Auto-detection requires Web Worker + OffscreenCanvas support. You can still draw manual blur boxes below."
    );
  }

  return new Promise<FaceDetectResult>((resolve, reject) => {
    const id = crypto.randomUUID();
    pending.set(id, { onProgress, resolve, reject });
    worker.postMessage({
      id,
      blob,
      device: getPreferredComputeDevice(),
    });
  });
}
