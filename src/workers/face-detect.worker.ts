import type { ComputeDevice } from "@/types/studio";
import {
  configureOnnxLogging,
  fetchModelWithProgress,
} from "@/lib/onnx-shared";
import {
  YUNET_INPUT_SIZE,
  YUNET_MODEL_BYTES,
  YUNET_MODEL_URL,
  decodeYuNetOutputs,
  rgba640ToYuNetBgrTensor,
  type DetectedFaceRaw,
} from "@/lib/image-ops/blur-face";
import { createWorkCanvas } from "@/lib/media-utils";

export interface FaceDetectWorkerRequest {
  id: string;
  blob: Blob;
  device: ComputeDevice;
}

export type FaceDetectWorkerResponse =
  | {
      type: "progress";
      id: string;
      stage: string;
    }
  | {
      type: "done";
      id: string;
      faces: DetectedFaceRaw[];
      natW: number;
      natH: number;
      durationMs: number;
    }
  | {
      type: "error";
      id: string;
      message: string;
    };

let cachedFaceSession: import("onnxruntime-web").InferenceSession | null = null;

async function getFaceSession(id: string, device: ComputeDevice) {
  await configureOnnxLogging(device);
  const ort = await import("onnxruntime-web");

  if (cachedFaceSession) return { ort, session: cachedFaceSession };

  self.postMessage({
    type: "progress",
    id,
    stage: "Downloading face detector (227 KB, cached locally)",
  } satisfies FaceDetectWorkerResponse);

  const modelBytes = await fetchModelWithProgress({
    url: YUNET_MODEL_URL,
    minBytes: 150_000,
    expectedBytes: YUNET_MODEL_BYTES,
  });

  // Tiny 227 KB detector runs instantaneously on WASM CPU everywhere without WebGPU shader stalls
  const session = await ort.InferenceSession.create(
    new Uint8Array(modelBytes),
    { executionProviders: ["wasm"] }
  );
  cachedFaceSession = session;
  return { ort, session };
}

self.addEventListener(
  "message",
  async (event: MessageEvent<FaceDetectWorkerRequest>) => {
    const req = event.data;
    const startedAt = performance.now();

    try {
      const bitmap = await createImageBitmap(req.blob, {
        imageOrientation: "from-image",
      });
      const natW = bitmap.width;
      const natH = bitmap.height;

      const scale = Math.min(YUNET_INPUT_SIZE / natW, YUNET_INPUT_SIZE / natH);
      const drawW = Math.max(1, Math.round(natW * scale));
      const drawH = Math.max(1, Math.round(natH * scale));

      const canvas = createWorkCanvas(YUNET_INPUT_SIZE, YUNET_INPUT_SIZE);
      const ctx = canvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!ctx) {
        bitmap.close();
        throw new Error("Canvas 2D context unavailable.");
      }

      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE);
      ctx.drawImage(bitmap, 0, 0, drawW, drawH);
      bitmap.close();

      const imgData = ctx.getImageData(0, 0, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE);
      const bgrTensor = rgba640ToYuNetBgrTensor(imgData.data, YUNET_INPUT_SIZE);

      const { ort, session } = await getFaceSession(req.id, req.device);
      self.postMessage({
        type: "progress",
        id: req.id,
        stage: "Scanning faces on-device",
      } satisfies FaceDetectWorkerResponse);

      const input = new ort.Tensor(
        "float32",
        bgrTensor,
        [1, 3, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE]
      );
      const outputs = await session.run({ input });

      // Return raw detections down to 0.15 so the UI confidence slider works instantaneously without re-inference
      const faces = decodeYuNetOutputs(
        {
          cls_8: (outputs.cls_8.data as Float32Array).slice(),
          cls_16: (outputs.cls_16.data as Float32Array).slice(),
          cls_32: (outputs.cls_32.data as Float32Array).slice(),
          obj_8: (outputs.obj_8.data as Float32Array).slice(),
          obj_16: (outputs.obj_16.data as Float32Array).slice(),
          obj_32: (outputs.obj_32.data as Float32Array).slice(),
          bbox_8: (outputs.bbox_8.data as Float32Array).slice(),
          bbox_16: (outputs.bbox_16.data as Float32Array).slice(),
          bbox_32: (outputs.bbox_32.data as Float32Array).slice(),
        },
        natW,
        natH,
        scale,
        0.15,
        0.35
      );

      input.dispose?.();
      for (const tensor of Object.values(outputs)) {
        tensor.dispose?.();
      }

      self.postMessage({
        type: "done",
        id: req.id,
        faces,
        natW,
        natH,
        durationMs: performance.now() - startedAt,
      } satisfies FaceDetectWorkerResponse);
    } catch (err) {
      self.postMessage({
        type: "error",
        id: req.id,
        message:
          err instanceof Error ? err.message : "Face detection failed.",
      } satisfies FaceDetectWorkerResponse);
    }
  }
);
