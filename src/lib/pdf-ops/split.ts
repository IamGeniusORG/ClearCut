import { PDFDocument } from "pdf-lib";
import {
  buildFixedChunkGroups,
  parsePageRangeGroups,
} from "./range-parser";
import { buildPdfFilename } from "./utils";

export interface SplitPdfOptions {
  mode: "ranges" | "fixed" | "extract-all";
  expression?: string;
  fixedChunkSize?: number;
  /** When mode="ranges", merge all listed ranges into a single PDF if true. */
  mergeRanges?: boolean;
  sourceName: string;
}

export interface SplitPdfPart {
  filename: string;
  bytes: Uint8Array;
  pageCount: number;
  label: string;
}

export async function splitPdf(
  sourceBytes: Uint8Array,
  options: SplitPdfOptions,
  onProgress?: (current: number, total: number) => void
): Promise<SplitPdfPart[]> {
  const source = await PDFDocument.load(sourceBytes);
  const totalPages = source.getPageCount();
  if (totalPages === 0) {
    throw new Error("PDF contains no pages.");
  }

  let groups: number[][];
  if (options.mode === "extract-all") {
    groups = Array.from({ length: totalPages }, (_, i) => [i]);
  } else if (options.mode === "fixed") {
    groups = buildFixedChunkGroups(totalPages, options.fixedChunkSize ?? 1);
  } else {
    const parsed = parsePageRangeGroups(options.expression ?? "", totalPages);
    if (parsed.error || parsed.groups.length === 0) {
      throw new Error(parsed.error ?? "Invalid page range.");
    }
    groups = options.mergeRanges ? [parsed.groups.flat()] : parsed.groups;
  }

  const parts: SplitPdfPart[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const indices = groups[i];
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(source, indices);
    for (const page of copied) {
      outDoc.addPage(page);
    }
    const bytes = await outDoc.save();
    const first = indices[0] + 1;
    const last = indices[indices.length - 1] + 1;
    const label =
      indices.length === 1
        ? `Page ${first}`
        : `Pages ${first}-${last}`;
    const suffix =
      options.mode === "extract-all"
        ? `_p${first}`
        : groups.length === 1
          ? "_split"
          : `_part_${i + 1}`;
    parts.push({
      filename: buildPdfFilename(options.sourceName, suffix, "pdf"),
      bytes,
      pageCount: indices.length,
      label,
    });
    onProgress?.(i + 1, groups.length);
  }

  return parts;
}
