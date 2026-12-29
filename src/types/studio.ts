export type ModelQuality = "isnet_quint8" | "isnet_fp16" | "isnet";

export type ComputeDevice = "gpu" | "cpu";

export type OutputFormat = "image/png" | "image/webp" | "image/jpeg";

export type ToolOutputMime = OutputFormat | "image/svg+xml";

export type BackgroundMode = "transparent" | "color";

export type ImageJobStatus = "queued" | "processing" | "done" | "error";

export type ToolId =
  | "remove-background"
  | "compress"
  | "resize"
  | "rotate"
  | "watermark";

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
  | "stamp";

export interface ToolDefinition {
  id: ToolId;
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

// --- Phase 1 Tool Settings ---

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
  outputFormat: OutputFormat | "original";
  svgPrecision: number;
}
