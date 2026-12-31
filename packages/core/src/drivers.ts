/**
 * Platform adapter contracts separating pure ClearCut operations from
 * browser APIs (Canvas, Cache API, WebGPU) and Node.js APIs (fs, sharp, cache dirs).
 */

export type CoreAssetKey =
  | "pdf-worker"
  | "qpdf-wasm"
  | "pdfjs-cmaps"
  | "pdfjs-fonts"
  | "pdfjs-wasm";

export interface CoreResult {
  bytes: Uint8Array;
  mimeType: string;
  suggestedSuffix: string;
  warnings: string[];
}

export interface AssetResolver {
  /** Browser: "/qpdf.wasm". Node: resolved from installed package path, not cwd. */
  resolve(asset: CoreAssetKey): string;
}

export interface ResizeOptions {
  width?: number;
  height?: number;
  fit?: "contain" | "cover" | "inside";
  format?: "jpeg" | "png" | "webp" | "gif";
  quality?: number;
}

export interface ConvertOptions {
  format: "jpeg" | "png" | "webp" | "gif";
  quality?: number;
  backgroundHex?: string;
}

export interface RenderPdfPageOptions {
  dpi?: number;
  format?: "jpeg" | "png";
  quality?: number;
}

export interface EncodedImage {
  bytes: Uint8Array;
  mimeType: string;
  width: number;
  height: number;
}

export interface RasterDriver {
  /** Browser: OffscreenCanvas / HTMLCanvasElement. Node: sharp / @napi-rs/canvas. */
  resize(input: Uint8Array, opts: ResizeOptions): Promise<EncodedImage>;
  convert(input: Uint8Array, opts: ConvertOptions): Promise<EncodedImage>;
  renderPdfPage(
    pdfBytes: Uint8Array,
    page: number,
    opts: RenderPdfPageOptions
  ): Promise<EncodedImage>;
}

export interface ModelCache {
  /** Browser: Cache API / IndexedDB. Node: XDG_CACHE_HOME / ~/.cache/clearcut / %LOCALAPPDATA%. */
  get(key: string): Promise<Uint8Array | null>;
  set(key: string, data: Uint8Array): Promise<void>;
}

export interface OnnxTensorLike {
  dims: readonly number[];
  type: string;
  data: Float32Array | Uint8Array | Int32Array;
}

export interface InferenceDriver {
  /** Optional — CLI works without it; lazy-loaded only when AI tools are invoked. */
  removeBackground?(
    input: Uint8Array,
    opts: { backgroundHex?: string }
  ): Promise<Uint8Array>;
  runOnnx?(
    modelId: string,
    inputs: Record<string, OnnxTensorLike>
  ): Promise<Record<string, OnnxTensorLike>>;
}
