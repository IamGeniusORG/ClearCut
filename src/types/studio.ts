export type ModelQuality = "isnet_quint8" | "isnet_fp16" | "isnet";

export type ComputeDevice = "gpu" | "cpu";

export type OutputFormat = "image/png" | "image/webp" | "image/jpeg";

export type ToolOutputMime = OutputFormat | "image/svg+xml" | "image/gif";

export type BackgroundMode = "transparent" | "color";

export type ImageJobStatus = "queued" | "processing" | "done" | "error";

export type ToolId =
  | "remove-background"
  | "compress"
  | "resize"
  | "rotate"
  | "watermark"
  | "convert-to-jpg"
  | "convert-from-jpg"
  | "crop"
  | "meme"
  | "editor"
  | "html-to-image"
  | "upscale"
  | "blur-face"
  | "remove-watermark";

export type ToolCategory =
  | "all"
  | "optimize"
  | "create"
  | "edit"
  | "convert"
  | "security";

export type ToolIconKey =
  | "scissors"
  | "minimize"
  | "maximize"
  | "rotate"
  | "stamp"
  | "to-jpg"
  | "from-jpg"
  | "crop"
  | "smile"
  | "sliders"
  | "code"
  | "upscale"
  | "blur-face"
  | "eraser";

export interface ToolDefinition {
  id: ToolId;
  suite?: "image" | "pdf";
  slug: string;
  name: string;
  shortName: string;
  category: Exclude<ToolCategory, "all">;
  description: string;
  icon: ToolIconKey;
  acceptedMimeTypes: string[];
  acceptedLabel: string;
  supportsSvg: boolean;
  isAi: boolean;
  filenameSuffix: string;
  accentClass: string;
  keywords: string[];
}

export interface BackgroundSettings {
  mode: BackgroundMode;
  color: string;
}

export interface ImageJob {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  originalUrl: string;
  cutoutBlob?: Blob;
  resultBlob?: Blob;
  resultUrl?: string;
  status: ImageJobStatus;
  progress: number;
  progressLabel?: string;
  durationMs?: number;
  error?: string;
}

export interface ToolJob<TSettings = Record<string, unknown>> {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  originalUrl: string;
  outputBlob?: Blob;
  outputUrl?: string;
  outputFormat?: ToolOutputMime;
  status: ImageJobStatus;
  progress: number;
  progressLabel?: string;
  durationMs?: number;
  error?: string;
  skippedReason?: string;
  metaLabel?: string;
  settingsSnapshot?: TSettings;
}

export interface HistoryItem {
  id: string;
  toolId: ToolId;
  toolLabel: string;
  name: string;
  sizeBytes: number;
  outputSizeBytes: number;
  width?: number;
  height?: number;
  originalBlob: Blob;
  outputBlob: Blob;
  outputFormat: ToolOutputMime;
  filenameSuffix: string;
  originalUrl: string;
  outputUrl: string;
  durationMs?: number;
  metaLabel?: string;
  createdAt: number;
}

export interface AddHistoryInput {
  toolId: ToolId;
  toolLabel: string;
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  originalBlob: Blob;
  outputBlob: Blob;
  outputFormat: ToolOutputMime;
  filenameSuffix: string;
  durationMs?: number;
  metaLabel?: string;
}

// --- Phase 1 & Phase 2 Tool Settings ---

export type RotateAction = "cw90" | "ccw90" | "180" | "flip-h" | "flip-v";
export type RotateScope = "all" | "landscape" | "portrait";

export interface RotateSettings {
  action: RotateAction;
  scope: RotateScope;
  outputFormat: OutputFormat | "original";
  quality: number;
}

export type ResizeMode = "pixels" | "percent";

export interface ResizeSettings {
  mode: ResizeMode;
  width: number;
  height: number;
  percent: number;
  maintainAspect: boolean;
  doNotEnlarge: boolean;
  outputFormat: OutputFormat | "original";
  quality: number;
}

export type WatermarkType = "text" | "image";

export type WatermarkAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface WatermarkSettings {
  type: WatermarkType;
  text: string;
  fontFamily: "sans" | "serif" | "mono";
  fontSize: number;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  rotation: number;
  tiled: boolean;
  tileGap: number;
  anchor: WatermarkAnchor;
  padding: number;
  imageScale: number;
  outputFormat: OutputFormat | "original";
  quality: number;
}

export type CompressPreset = "balanced" | "smallest" | "high-quality" | "custom";

export interface CompressSettings {
  preset: CompressPreset;
  quality: number;
  pngColors: number; // 0 = lossless, 16..256 = quantized palette
  gifColors: number; // 16..256 palette size for animated GIFs
  gifFrameStep: number; // 1 = keep all frames, 2 = keep every 2nd frame
  outputFormat: OutputFormat | "original";
  svgPrecision: number;
}

export interface ConvertToJpgSettings {
  quality: number;
  matteColor: string;
}

export type ConvertFromJpgTarget = "image/png" | "image/webp" | "image/gif";

export interface ConvertFromJpgSettings {
  targetFormat: ConvertFromJpgTarget;
  quality: number;
  gifColors: number;
}

export type GifFitMode = "contain" | "cover";

export interface AnimatedGifSettings {
  width: number;
  height: number;
  fit: GifFitMode;
  matteColor: string;
  loopCount: number; // 0 = infinite
  globalDelayMs: number;
  colors: number; // 16..256
}

// --- Phase 3 Tool Settings ---

export type CropAspectPreset =
  | "free"
  | "1:1"
  | "4:5"
  | "16:9"
  | "9:16"
  | "3:2"
  | "2:3";

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BatchCropSettings {
  aspectPreset: Exclude<CropAspectPreset, "free">;
  outputFormat: OutputFormat | "original";
  quality: number;
}

export type HtmlExportFormat = OutputFormat | "image/svg+xml";

export interface UrlCaptureRequest {
  url: string;
  width: number;
  height: number;
  scale: 1 | 2;
  format: OutputFormat;
  fullPage?: boolean;
}

/**
 * Unused adapter interface reserved for optional future Playwright/Chromium
 * server-backed URL capture. Not wired into any client UI in the static build.
 */
export interface UrlCaptureAdapter {
  readonly id: string;
  capture(request: UrlCaptureRequest): Promise<Blob>;
}

// --- Phase 4 AI Tool Settings ---

export type UpscaleScale = 2 | 4;
export type UpscaleEngine = "ai" | "fast";

export type RedactionStyle = "blur" | "pixelate" | "blackout";

export interface RedactionBox {
  id: string;
  x: number; // natural px
  y: number; // natural px
  width: number; // natural px
  height: number; // natural px
  source: "auto" | "manual";
  score?: number;
  enabled: boolean;
}

export type InpaintMode = "ai" | "smart" | "heal" | "deblend";
export type DeblendTone = "auto" | "light" | "dark";
export type MaskToolKind = "brush" | "box" | "erase";

export interface MaskPoint {
  x: number; // natural px
  y: number; // natural px
}

export type MaskAction =
  | {
      id: string;
      kind: "stroke";
      erase: boolean;
      radius: number; // natural px
      points: MaskPoint[];
    }
  | {
      id: string;
      kind: "rect";
      erase: boolean;
      x: number; // natural px
      y: number; // natural px
      width: number; // natural px
      height: number; // natural px
    };
