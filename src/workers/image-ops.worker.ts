import type {
  CompressSettings,
  ResizeSettings,
  RotateSettings,
  ToolOutputMime,
  WatermarkSettings,
} from "@/types/studio";
import { rotateImageBlob } from "@/lib/image-ops/rotate";
import { resizeImageBlob } from "@/lib/image-ops/resize";
import { watermarkImageBlob } from "@/lib/image-ops/watermark";
import { compressImageBlob } from "@/lib/image-ops/compress";

export type ImageOpsWorkerRequest =
  | {
      type: "rotate";
      id: string;
      blob: Blob;
      settings: RotateSettings;
    }
  | {
      type: "resize";
      id: string;
      blob: Blob;
      name: string;
      settings: ResizeSettings;
    }
  | {
      type: "watermark";
      id: string;
      blob: Blob;
      settings: WatermarkSettings;
      logoBlob?: Blob | null;
    }
  | {
      type: "compress";
      id: string;
      blob: Blob;
      name: string;
      settings: CompressSettings;
    };

export type ImageOpsWorkerResponse =
  | {
      type: "done";
      id: string;
      blob: Blob;
      width: number;
      height: number;
      format: ToolOutputMime;
      metaLabel: string;
      skipped?: boolean;
      durationMs: number;
    }
  | {
      type: "error";
      id: string;
      message: string;
    };

self.addEventListener(
  "message",
  async (event: MessageEvent<ImageOpsWorkerRequest>) => {
    const req = event.data;
    const startedAt = performance.now();

    try {
      if (req.type === "rotate") {
        const res = await rotateImageBlob(req.blob, req.settings);
        const message: ImageOpsWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          skipped: res.skipped,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(message);
        return;
      }

      if (req.type === "resize") {
        const res = await resizeImageBlob(req.blob, req.name, req.settings);
        const message: ImageOpsWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(message);
        return;
      }

      if (req.type === "watermark") {
        const res = await watermarkImageBlob(
          req.blob,
          req.settings,
          req.logoBlob
        );
        const message: ImageOpsWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(message);
        return;
      }

      if (req.type === "compress") {
        const res = await compressImageBlob(req.blob, req.name, req.settings);
        const message: ImageOpsWorkerResponse = {
          type: "done",
          id: req.id,
          blob: res.blob,
          width: res.width,
          height: res.height,
          format: res.format,
          metaLabel: res.metaLabel,
          durationMs: performance.now() - startedAt,
        };
        self.postMessage(message);
      }
    } catch (err) {
      const message: ImageOpsWorkerResponse = {
        type: "error",
        id: req.id,
        message:
          err instanceof Error ? err.message : "Failed to process image.",
      };
      self.postMessage(message);
    }
  }
);
