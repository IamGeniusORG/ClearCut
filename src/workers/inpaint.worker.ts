import type {
  ComputeDevice,
  DeblendTone,
  InpaintMode,
  MaskAction,
  OutputFormat,
} from "@/types/studio";
import {
  configureOnnxLogging,
  fetchModelWithProgress,
} from "@/lib/onnx-shared";
import {
  MIGAN_MAX_CROP_SIZE,
  MIGAN_MODEL_BYTES,
  MIGAN_MODEL_URL,
  compositeInpaintedCrop,
  computeInpaintCropRect,
  countMaskedPixels,
  inpaintRgba,
  miganResultToRgba,
  rasterizeMaskActions,
  rgbaCropToMiganTensors,
} from "@/lib/image-ops/inpaint";
import {
  createWorkCanvas,
  encodeCanvasToBlob,
  resolveBlobFormat,
} from "@/lib/media-utils";

export interface InpaintWorkerRequest {
  id: string;
  blob: Blob;
  actions: MaskAction[];
  expandPx: number;
  mode: InpaintMode;
  device: ComputeDevice;
  deblendTone: DeblendTone;
  deblendOpacity: number;
  outputFormat: OutputFormat;
  quality: number;
}

export type InpaintWorkerResponse =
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
      maskedPixels: number;
      usedEngine: "ai-wasm" | "smart" | "heal" | "deblend";
      fallbackReason?: string;
      durationMs: number;
    }
  | {
      type: "error";
      id: string;
      message: string;
    };

let cachedModelBytes: ArrayBuffer | null = null;
let cachedSession: import("onnxruntime-web").InferenceSession | null = null;

async function getMiganSession(id: string): Promise<{
  ort: typeof import("onnxruntime-web");
  session: import("onnxruntime-web").InferenceSession;
}> {
  // Keep WASM thread pool conservative so AI tools never exhaust browser renderer memory
  await configureOnnxLogging("cpu", 2);
  const ort = await import("onnxruntime-web");

  if (cachedSession) {
    return { ort, session: cachedSession };
  }

  if (!cachedModelBytes) {
    self.postMessage({
      type: "progress",
      id,
      percent: 5,
      stage: "Downloading AI inpainter (26.8 MB, cached once)",
    } satisfies InpaintWorkerResponse);

    cachedModelBytes = await fetchModelWithProgress({
      url: MIGAN_MODEL_URL,
      minBytes: 25_000_000,
      expectedBytes: MIGAN_MODEL_BYTES,
      onProgress: (loaded, total) => {
        const pct =
          total > 0 ? Math.min(45, 5 + Math.round((loaded / total) * 40)) : 20;
        self.postMessage({
          type: "progress",
          id,
          percent: pct,
          stage:
            total > 0
              ? `Downloading AI model (${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`
              : "Downloading AI model...",
        } satisfies InpaintWorkerResponse);
      },
    });
  }

  self.postMessage({
    type: "progress",
    id,
    percent: 48,
    stage: "Initializing AI inpainter",
  } satisfies InpaintWorkerResponse);

  const session = await ort.InferenceSession.create(
    new Uint8Array(cachedModelBytes),
    { executionProviders: ["wasm"] }
  );
  cachedSession = session;
  return { ort, session };
}

async function runMiganInpaint(
  id: string,
  baseRgba: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8Array
): Promise<Uint8ClampedArray> {
  const crop = computeInpaintCropRect(mask, width, height);
  if (!crop) return baseRgba;

  // Build crop RGBA & crop mask at crop resolution
  const cropCanvas = createWorkCanvas(crop.width, crop.height);
  const cropCtx = cropCanvas.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!cropCtx) throw new Error("Canvas 2D context unavailable.");

  const cropImgData = cropCtx.createImageData(crop.width, crop.height);
  const cropMask = new Uint8Array(crop.width * crop.height);
  for (let cy = 0; cy < crop.height; cy += 1) {
    const srcRow = (crop.y + cy) * width;
    const dstRow = cy * crop.width;
    for (let cx = 0; cx < crop.width; cx += 1) {
      const mIdx = srcRow + crop.x + cx;
      const s = mIdx * 4;
      const d = (dstRow + cx) * 4;
      cropImgData.data[d] = baseRgba[s];
      cropImgData.data[d + 1] = baseRgba[s + 1];
      cropImgData.data[d + 2] = baseRgba[s + 2];
      cropImgData.data[d + 3] = 255;
      cropMask[dstRow + cx] = mask[mIdx];
    }
  }
  cropCtx.putImageData(cropImgData, 0, 0);

  // Downscale large crops to <= 512 px for fast, sharp MI-GAN synthesis
  const scale = Math.min(
    1,
    MIGAN_MAX_CROP_SIZE / Math.max(crop.width, crop.height)
  );
  const inferW = Math.max(32, Math.round(crop.width * scale));
  const inferH = Math.max(32, Math.round(crop.height * scale));

  let inferRgba: Uint8ClampedArray;
  let inferMask: Uint8Array;
  if (inferW === crop.width && inferH === crop.height) {
    inferRgba = cropImgData.data;
    inferMask = cropMask;
  } else {
    const scaledCanvas = createWorkCanvas(inferW, inferH);
    const scaledCtx = scaledCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!scaledCtx) throw new Error("Canvas 2D context unavailable.");
    scaledCtx.imageSmoothingEnabled = true;
    scaledCtx.imageSmoothingQuality = "high";
    scaledCtx.drawImage(cropCanvas, 0, 0, inferW, inferH);
    inferRgba = scaledCtx.getImageData(0, 0, inferW, inferH).data;

    // Resize mask cleanly with nearest-neighbor sampling so holes stay crisp
    inferMask = new Uint8Array(inferW * inferH);
    for (let y = 0; y < inferH; y += 1) {
      const sy = Math.min(crop.height - 1, Math.floor((y / inferH) * crop.height));
      for (let x = 0; x < inferW; x += 1) {
        const sx = Math.min(crop.width - 1, Math.floor((x / inferW) * crop.width));
        inferMask[y * inferW + x] = cropMask[sy * crop.width + sx];
      }
    }
  }

  const { ort, session } = await getMiganSession(id);
  self.postMessage({
    type: "progress",
    id,
    percent: 62,
    stage: "Reconstructing area with AI (MI-GAN)",
  } satisfies InpaintWorkerResponse);

  const { image, mask: maskTensorData } = rgbaCropToMiganTensors(
    inferRgba,
    inferMask,
    inferW,
    inferH
  );
  const tImage = new ort.Tensor("uint8", image, [1, 3, inferH, inferW]);
  const tMask = new ort.Tensor("uint8", maskTensorData, [1, 1, inferH, inferW]);

  const outputs = await session.run({ image: tImage, mask: tMask });
  const outTensor = outputs.result ?? Object.values(outputs)[0];
  const resultBytes = (outTensor.data as Uint8Array).slice();

  tImage.dispose?.();
  tMask.dispose?.();
  for (const t of Object.values(outputs)) {
    t.dispose?.();
  }

  self.postMessage({
    type: "progress",
    id,
    percent: 88,
    stage: "Blending into full-resolution image",
  } satisfies InpaintWorkerResponse);

  const patchRgbaAtInferSize = miganResultToRgba(resultBytes, inferW, inferH);

  let finalPatchRgba: Uint8ClampedArray;
  if (inferW === crop.width && inferH === crop.height) {
    finalPatchRgba = patchRgbaAtInferSize;
  } else {
    const pCanvas = createWorkCanvas(inferW, inferH);
    const pCtx = pCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!pCtx) throw new Error("Canvas 2D context unavailable.");
    pCtx.putImageData(
      new ImageData(
        new Uint8ClampedArray(patchRgbaAtInferSize),
        inferW,
        inferH
      ),
      0,
      0
    );

    const upCanvas = createWorkCanvas(crop.width, crop.height);
    const upCtx = upCanvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!upCtx) throw new Error("Canvas 2D context unavailable.");
    upCtx.imageSmoothingEnabled = true;
    upCtx.imageSmoothingQuality = "high";
    upCtx.drawImage(pCanvas, 0, 0, crop.width, crop.height);
    finalPatchRgba = upCtx.getImageData(0, 0, crop.width, crop.height).data;
  }

  return compositeInpaintedCrop(
    baseRgba,
    width,
    height,
    mask,
    crop,
    finalPatchRgba
  );
}

self.addEventListener(
  "message",
  async (event: MessageEvent<InpaintWorkerRequest>) => {
    const req = event.data;
    const startedAt = performance.now();

    try {
      const bitmap = await createImageBitmap(req.blob, {
        imageOrientation: "from-image",
      });
      const width = bitmap.width;
      const height = bitmap.height;

      const canvas = createWorkCanvas(width, height);
      const ctx = canvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!ctx) {
        bitmap.close();
        throw new Error("Canvas 2D context unavailable.");
      }

      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();

      const imgData = ctx.getImageData(0, 0, width, height);
      const mask = rasterizeMaskActions(width, height, req.actions, req.expandPx);
      const maskedPixels = countMaskedPixels(mask);

      if (maskedPixels === 0) {
        throw new Error("Brush or draw a box over the region to remove first.");
      }

      let cleaned: Uint8ClampedArray;
      let usedEngine: "ai-wasm" | "smart" | "heal" | "deblend" =
        req.mode === "ai" ? "ai-wasm" : req.mode;
      let fallbackReason: string | undefined;

      if (req.mode === "ai") {
        try {
          cleaned = await runMiganInpaint(
            req.id,
            imgData.data,
            width,
            height,
            mask
          );
        } catch (aiErr) {
          console.warn(
            "[ClearCut Unmark] AI inpainting failed; falling back to Fast Inpaint:",
            aiErr
          );
          usedEngine = "smart";
          fallbackReason =
            "AI inpainter unavailable on this device or offline — used instant boundary inpaint fallback.";
          cleaned = inpaintRgba({
            rgba: imgData.data,
            width,
            height,
            mask,
            mode: "smart",
            onProgress: (percent, stage) => {
              self.postMessage({
                type: "progress",
                id: req.id,
                percent,
                stage,
              } satisfies InpaintWorkerResponse);
            },
          });
        }
      } else {
        cleaned = inpaintRgba({
          rgba: imgData.data,
          width,
          height,
          mask,
          mode: req.mode,
          deblendTone: req.deblendTone,
          deblendOpacity: req.deblendOpacity,
          onProgress: (percent, stage) => {
            self.postMessage({
              type: "progress",
              id: req.id,
              percent,
              stage,
            } satisfies InpaintWorkerResponse);
          },
        });
      }

      const outCanvas = createWorkCanvas(width, height);
      const outCtx = outCanvas.getContext("2d") as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (!outCtx) throw new Error("Canvas 2D context unavailable.");

      if (req.outputFormat === "image/jpeg") {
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
        req.outputFormat,
        req.quality
      );
      const actualFormat = resolveBlobFormat(encoded, req.outputFormat);

      self.postMessage({
        type: "done",
        id: req.id,
        blob: encoded,
        width,
        height,
        format: actualFormat,
        maskedPixels,
        usedEngine,
        fallbackReason,
        durationMs: performance.now() - startedAt,
      } satisfies InpaintWorkerResponse);
    } catch (err) {
      self.postMessage({
        type: "error",
        id: req.id,
        message:
          err instanceof Error ? err.message : "Watermark removal failed.",
      } satisfies InpaintWorkerResponse);
    }
  }
);
