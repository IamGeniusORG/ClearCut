import type {
  AnimatedGifSettings,
  ConvertFromJpgSettings,
  ConvertToJpgSettings,
  ToolOutputMime,
} from "@/types/studio";
import {
  convertBlobFromJpg,
  convertBlobToJpg,
} from "@/lib/image-ops/convert";
import { encodeGifBlob, type CompositedGifFrame } from "@/lib/image-ops/gif";
import { createWorkCanvas } from "@/lib/media-utils";

export interface AnimatedGifInputFrame {
  blob: Blob;
  delayMs: number;
}

export type ConvertWorkerRequest =
  | {
      type: "to-jpg";
      id: string;
      blob: Blob;
      name: string;
      settings: ConvertToJpgSettings;
    }
  | {
      type: "from-jpg";
      id: string;
      blob: Blob;
      settings: ConvertFromJpgSettings;
    }
  | {
      type: "create-animated-gif";
      id: string;
      frames: AnimatedGifInputFrame[];
      settings: AnimatedGifSettings;
    };

export type ConvertWorkerResponse =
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
      format: ToolOutputMime;
      metaLabel: string;
      durationMs: number;
    }
  | {
      type: "error";
      id: string;
      message: string;
    };

function hasTransparency(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 128) return true;
  }
  return false;
}

self.addEventListener(
  "message",
  async (event: MessageEvent<ConvertWorkerRequest>) => {
    const req = event.data;
    const startedAt = performance.now();

    try {
      if (req.type === "to-jpg") {
        const res = await convertBlobToJpg(req.blob, req.name, req.settings);
        const msg: ConvertWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(msg);
        return;
      }

      if (req.type === "from-jpg") {
        const res = await convertBlobFromJpg(req.blob, req.settings);
        const msg: ConvertWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(msg);
        return;
      }

      if (req.type === "create-animated-gif") {
        const { width, height, fit, matteColor, loopCount, colors } =
          req.settings;
        const compositedFrames: CompositedGifFrame[] = [];

        for (let i = 0; i < req.frames.length; i += 1) {
          const item = req.frames[i];
          const bitmap = await createImageBitmap(item.blob, {
            imageOrientation: "from-image",
          });
          try {
            const canvas = createWorkCanvas(width, height);
            const ctx = canvas.getContext("2d") as
              | CanvasRenderingContext2D
              | OffscreenCanvasRenderingContext2D
              | null;
            if (!ctx) throw new Error("Canvas 2D context unavailable.");

            ctx.fillStyle = matteColor || "#09090b";
            ctx.fillRect(0, 0, width, height);

            const scale =
              fit === "cover"
                ? Math.max(width / bitmap.width, height / bitmap.height)
                : Math.min(width / bitmap.width, height / bitmap.height);
            const drawW = bitmap.width * scale;
            const drawH = bitmap.height * scale;
            const offsetX = (width - drawW) / 2;
            const offsetY = (height - drawH) / 2;

            ctx.drawImage(bitmap, offsetX, offsetY, drawW, drawH);
            const imageData = ctx.getImageData(0, 0, width, height);

            compositedFrames.push({
              rgba: imageData.data,
              width,
              height,
              delayMs: Math.max(20, Math.round(item.delayMs)),
              hasTransparency: hasTransparency(imageData.data),
            });
          } finally {
            bitmap.close();
          }

          self.postMessage({
            type: "progress",
            id: req.id,
            percent: Math.round(((i + 1) / req.frames.length) * 50),
            stage: `Preparing frame ${i + 1}/${req.frames.length}`,
          } satisfies ConvertWorkerResponse);
        }

        const gifBlob = encodeGifBlob({
          frames: compositedFrames,
          width,
          height,
          loopCount,
          colors,
          onProgress: (pct) => {
            self.postMessage({
              type: "progress",
              id: req.id,
              percent: 50 + Math.round(pct * 0.5),
              stage: "Encoding animated GIF",
            } satisfies ConvertWorkerResponse);
          },
        });

        const msg: ConvertWorkerResponse = {
          type: "done",
          id: req.id,
          blob: gifBlob,
          width,
          height,
          format: "image/gif",
          metaLabel: `${req.frames.length} frames`,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(msg);
      }
    } catch (err) {
      const msg: ConvertWorkerResponse = {
        type: "error",
        id: req.id,
        message:
          err instanceof Error ? err.message : "Conversion failed.",
      };
      self.postMessage(msg);
    }
  }
);
