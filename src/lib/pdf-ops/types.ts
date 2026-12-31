export type PdfToolCategory =
  | "all"
  | "workflows"
  | "organize"
  | "optimize"
  | "convert"
  | "edit"
  | "security"
  | "intelligence";

export type PdfExecutionTier =
  | "local-js"
  | "lazy-wasm"
  | "lazy-ai-ocr"
  | "hybrid-server";

export type PdfPhase = 1 | 2 | 3 | 4;

export type PdfToolId =
  | "pdf-merge"
  | "pdf-split"
  | "pdf-organize"
  | "pdf-rotate"
  | "pdf-page-numbers"
  | "pdf-watermark"
  | "pdf-jpg-to-pdf"
  | "pdf-to-jpg"
  | "pdf-crop"
  | "pdf-compress"
  | "pdf-repair"
  | "pdf-sign"
  | "pdf-edit"
  | "pdf-redact"
  | "pdf-forms"
  | "pdf-compare"
  | "pdf-scan"
  | "pdf-to-markdown"
  | "pdf-protect"
  | "pdf-unlock"
  | "pdf-to-pdfa"
  | "pdf-ocr"
  | "pdf-html-to-pdf"
  | "pdf-to-word"
  | "pdf-to-ppt"
  | "pdf-to-excel"
  | "pdf-word-to-pdf"
  | "pdf-ppt-to-pdf"
  | "pdf-excel-to-pdf"
  | "pdf-ai-summarizer"
  | "pdf-translate"
  | "pdf-workflows";

export interface PdfToolDefinition {
  id: PdfToolId;
  suite: "pdf";
  slug: string; // mounted under /pdf/<slug> once shipped
  name: string;
  shortName: string;
  category: Exclude<PdfToolCategory, "all">;
  phase: PdfPhase;
  executionTier: PdfExecutionTier;
  description: string;
  acceptedMimeTypes: string[];
  acceptedLabel: string;
  filenameSuffix: string;
  status: "planned" | "shipped";
  caveat?: string;
}

export interface PdfPageRef {
  sourceIndex: number; // index into uploaded files array
  pageIndex: number; // 0-based page index within that PDF
  rotation: 0 | 90 | 180 | 270;
  label?: string;
}

export interface PdfRangeSpec {
  /** 1-based inclusive page numbers/ranges, e.g. "1-3, 5, 8-10". */
  expression: string;
  mode: "ranges" | "fixed" | "extract-all";
  fixedChunkSize?: number;
}

export interface PdfOpResult {
  blob: Blob;
  filename: string;
  pageCount?: number;
  width?: number;
  height?: number;
  durationMs: number;
  metaLabel?: string;
}

export interface PdfWorkflowStep {
  id: string;
  toolId: PdfToolId;
  config: Record<string, unknown>;
}

/**
 * Unused adapter interface reserved for optional future server-backed PDF tasks
 * (high-fidelity Office conversion, full URL-to-PDF via Playwright, or cloud LLM translation).
 * Not wired into client UI in the static zero-server build.
 */
export interface PdfServerAdapter {
  readonly id: string;
  readonly supportedTools: PdfToolId[];
  execute(
    toolId: PdfToolId,
    files: File[],
    options: Record<string, unknown>
  ): Promise<Blob>;
}
