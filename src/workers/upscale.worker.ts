import type { ComputeDevice, OutputFormat, UpscaleScale } from "@/types/studio";
import {
  configureOnnxLogging,
  fetchModelWithProgress,
} from "@/lib/onnx-shared";
import {
  ESRGAN_MODEL_BYTES,
  ESRGAN_MODEL_URL,
  blendTileIntoAccumulator,
  computeUpscaleOutputSize,
  finalizeAccumulator,
  nchwFloat32ToRgba,
  planUpscaleTiles,
  rgbaTileToNchwFloat32,
} from "@/lib/image-ops/upscale";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveBlobFormat,
} from "@/lib/media-utils";

export interface UpscaleWorkerRequest {
  id: string;
  blob: Blob;
  scale: UpscaleScale;
  device: ComputeDevice;
  outputFormat: OutputFormat;
  quality: number;
  tileSize: number;
}

export type UpscaleWorkerResponse =
  | {
      type: "progress";
      id: string;
      percent: number;
      stage: string;
    }
  | {
      type: "done";
      id: string;
      blob: Blob;
      width: number;
      height: number;
      format: OutputFormat;
      usedEngine: "ai-webgpu" | "ai-wasm";
      capped: boolean;
      durationMs: number;
    }
  | {
      type: "error";
      id: string;
      message: string;
    };

let cachedModelBytes: ArrayBuffer | null = null;
let cachedSession: {
  session: import("onnxruntime-web").InferenceSession;
  usedEngine: "ai-webgpu" | "ai-wasm";
} | null = null;

async function ensureModelBytes(id: string): Promise<ArrayBuffer> {
  if (cachedModelBytes) return cachedModelBytes;

  self.postMessage({
    type: "progress",
    id,
    percent: 4,
    stage: "Downloading AI upscaler (4.65 MB, cached locally)",
  } satisfies UpscaleWorkerResponse);

  cachedModelBytes = await fetchModelWithProgress({
    url: ESRGAN_MODEL_URL,
    minBytes: 4_000_000,
    expectedBytes: ESRGAN_MODEL_BYTES,
    onProgress: (loaded, total) => {
      const pct = total > 0 ? Math.min(25, Math.round((loaded / total) * 25)) : 12;
      self.postMessage({
        type: "progress",
        id,
        percent: pct,
        stage:
          total > 0
            ? `Downloading model (${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`
            : "Downloading AI model...",
      } satisfies UpscaleWorkerResponse);
    },
  });
  return cachedModelBytes;
}

async function createWasmSession(
  ort: typeof import("onnxruntime-web"),
  modelBytes: ArrayBuffer
): Promise<{
  ort: typeof import("onnxruntime-web");
  session: import("onnxruntime-web").InferenceSession;
  usedEngine: "ai-wasm";
}> {
  const session = await ort.InferenceSession.create(
    new Uint8Array(modelBytes),
    { executionProviders: ["wasm"] }
  );
  cachedSession = { session, usedEngine: "ai-wasm" };
  return { ort, session, usedEngine: "ai-wasm" };
}

async function getUpscaleSession(
  id: string,
  device: ComputeDevice,
  forceWasm = false
): Promise<{
  ort: typeof import("onnxruntime-web");
  session: import("onnxruntime-web").InferenceSession;
  usedEngine: "ai-webgpu" | "ai-wasm";
}> {
  await configureOnnxLogging(
    forceWasm ? "cpu" : device,
    Math.min(4, typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 2 : 2)
  );
  const ort = await import("onnxruntime-web");

  if (cachedSession && (!forceWasm || cachedSession.usedEngine === "ai-wasm")) {
    if (cachedSession.usedEngine === "ai-webgpu") {
      const ortGpu = await import("onnxruntime-web/webgpu");
      return { ort: ortGpu as unknown as typeof ort, ...cachedSession };
    }
    return { ort, ...cachedSession };
  }

  const modelBytes = await ensureModelBytes(id);

  if (
    !forceWasm &&
    device === "gpu" &&
    typeof navigator !== "undefined" &&
    "gpu" in navigator
  ) {
    try {
      const ortGpu = await import("onnxruntime-web/webgpu");
      const session = await ortGpu.InferenceSession.create(
        new Uint8Array(modelBytes),
        { executionProviders: ["webgpu"] }
      );
      cachedSession = { session, usedEngine: "ai-webgpu" };
      return { ort: ortGpu as unknown as typeof ort, ...cachedSession };
    } catch {
      // Fall through to WASM CPU automatically
    }
  }

  return createWasmSession(ort, modelBytes);
}

async function runTiledInference(
  id: string,
  srcData: Uint8ClampedArray,
  neuralInputW: number,
  neuralInputH: number,
  tileSize: number,
  ort: typeof import("onnxruntime-web"),
  session: import("onnxruntime-web").InferenceSession
): Promise<Uint8ClampedArray> {
  const fullOutW = neuralInputW * 4;
  const fullOutH = neuralInputH * 4;
  const tiles = planUpscaleTiles(neuralInputW, neuralInputH, tileSize, 12);
  const accRgba = new Float32Array(fullOutW * fullOutH * 4);
  const accWeight = new Float32Array(fullOutW * fullOutH);

  for (let i = 0; i < tiles.length; i += 1) {
    const tile = tiles[i];
    const inputData = rgbaTileToNchwFloat32(srcData, neuralInputW, tile);
    const inputTensor = new ort.Tensor("float32", inputData, [
      1,
      3,
      tile.padH,
      tile.padW,
    ]);

    const outputs = await session.run({ input: inputTensor });
    const outputTensor = outputs.output ?? Object.values(outputs)[0];
    const outFloat = outputTensor.data as Float32Array;
    const tileRgba = nchwFloat32ToRgba(outFloat, tile.padW * 4, tile.padH * 4);
    inputTensor.dispose?.();
    for (const tensor of Object.values(outputs)) {
      tensor.dispose?.();
    }

    blendTileIntoAccumulator(
      accRgba,
      accWeight,
      fullOutW,
      fullOutH,
      tileRgba,
      tile,
      4,
      16
    );

    const pct = 25 + Math.round(((i + 1) / tiles.length) * 65);
    self.postMessage({
      type: "progress",
      id,
      percent: pct,
      stage: `Upscaling tile ${i + 1}/${tiles.length}`,
    } satisfies UpscaleWorkerResponse);
  }

  return finalizeAccumulator(accRgba, accWeight, fullOutW, fullOutH);
}

self.addEventListener(
  "message",
  async (event: MessageEvent<UpscaleWorkerRequest>) => {
    const req = event.data;
    const startedAt = performance.now();

    try {
      const bitmap = await createImageBitmap(req.blob, {
        imageOrientation: "from-image",
      });
      const target = computeUpscaleOutputSize(
        bitmap.width,
        bitmap.height,
        req.scale
      );

      // Compute safe neural base resolution (model is always fixed 4x; for 2x we downsample cleanly afterward)
      const neuralInputW = Math.max(
        1,
        Math.min(bitmap.width, Math.ceil(target.width / 4))
      );
      const neuralInputH = Math.max(
        1,
        Math.min(bitmap.height, Math.ceil(target.height / 4))
      );

      const inCanvas = createWorkCanvas(neuralInputW, neuralInputH);
      const inCtx = inCanvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!inCtx) {
        bitmap.close();
        throw new Error("Canvas 2D context unavailable.");
      }

      inCtx.imageSmoothingEnabled = true;
      inCtx.imageSmoothingQuality = "high";
      inCtx.drawImage(bitmap, 0, 0, neuralInputW, neuralInputH);
      bitmap.close();

      const srcData = inCtx.getImageData(0, 0, neuralInputW, neuralInputH).data;
      const fullOutW = neuralInputW * 4;
      const fullOutH = neuralInputH * 4;
      let { ort, session, usedEngine } = await getUpscaleSession(
        req.id,
        req.device
      );

      let mergedRgba: Uint8ClampedArray;
      try {
        mergedRgba = await runTiledInference(
          req.id,
          srcData,
          neuralInputW,
          neuralInputH,
          req.tileSize,
          ort,
          session
        );
      } catch (inferErr) {
        if (usedEngine === "ai-webgpu") {
          console.warn(
            "[ClearCut Upscale] WebGPU kernel failed; retrying on AI WASM:",
            inferErr
          );
          self.postMessage({
            type: "progress",
            id: req.id,
            percent: 25,
            stage: "Switching to WASM CPU engine...",
          } satisfies UpscaleWorkerResponse);
          cachedSession = null;
          const wasm = await getUpscaleSession(req.id, "cpu", true);
          ort = wasm.ort;
          session = wasm.session;
          usedEngine = wasm.usedEngine;
          mergedRgba = await runTiledInference(
            req.id,
            srcData,
            neuralInputW,
            neuralInputH,
            req.tileSize,
            ort,
            session
          );
        } else {
          throw inferErr;
        }
      }

      const fullCanvas = createWorkCanvas(fullOutW, fullOutH);
      const fullCtx = fullCanvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!fullCtx) throw new Error("Canvas 2D context unavailable.");
      fullCtx.putImageData(
        new ImageData(new Uint8ClampedArray(mergedRgba), fullOutW, fullOutH),
        0,
        0
      );

      let finalCanvas = fullCanvas;
      if (fullOutW !== target.width || fullOutH !== target.height) {
        finalCanvas = createWorkCanvas(target.width, target.height);
        const finalCtx = finalCanvas.getContext("2d") as
          | CanvasRenderingContext2D
          | OffscreenCanvasRenderingContext2D
          | null;
        if (!finalCtx) throw new Error("Canvas 2D context unavailable.");
        finalCtx.imageSmoothingEnabled = true;
        finalCtx.imageSmoothingQuality = "high";
        finalCtx.drawImage(fullCanvas, 0, 0, target.width, target.height);
      }

      const encoded = await encodeCanvasToBlob(
        finalCanvas,
        req.outputFormat,
        req.quality
      );
      const actualFormat = resolveBlobFormat(encoded, req.outputFormat);

      self.postMessage({
        type: "done",
        id: req.id,
        blob: encoded,
        width: target.width,
        height: target.height,
        format: actualFormat,
        usedEngine,
        capped: target.capped,
        durationMs: performance.now() - startedAt,
      } satisfies UpscaleWorkerResponse);
    } catch (err) {
      self.postMessage({
        type: "error",
        id: req.id,
        message: err instanceof Error ? err.message : "AI upscaling failed.",
      } satisfies UpscaleWorkerResponse);
    }
  }
);
