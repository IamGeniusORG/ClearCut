import JSZip from "jszip";
import type { ImageJob, OutputFormat, ToolOutputMime } from "@/types/studio";
import {
  formatBytes,
  formatDuration,
  getExtensionForMime,
  resolveBlobFormat,
  resolveToolOutputMime,
} from "@/lib/media-utils";

export { formatBytes, formatDuration, resolveBlobFormat };

export function getExtensionForFormat(format: OutputFormat): string {
  return getExtensionForMime(format);
}

export function buildOutputFilename(
  originalName: string,
  format: ToolOutputMime,
  usedNames?: Set<string>,
  suffix = "_no_bg"
): string {
  const dotIndex = originalName.lastIndexOf(".");
  const stem = dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName;
  const ext = getExtensionForMime(format);

  let candidate = `${stem}${suffix}.${ext}`;
  if (!usedNames) {
    return candidate;
  }

  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${stem}${suffix}_${counter}.${ext}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export interface ZipExportEntry {
  name: string;
  blob: Blob;
  format?: ToolOutputMime;
  suffix?: string;
}

export async function createToolZip(
  entries: ZipExportEntry[],
  defaultSuffix = "_clearcut",
  defaultFormat: ToolOutputMime = "image/png"
): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const entry of entries) {
    const actualFormat = resolveToolOutputMime(
      entry.blob,
      entry.format ?? defaultFormat
    );
    const filename = buildOutputFilename(
      entry.name,
      actualFormat,
      usedNames,
      entry.suffix ?? defaultSuffix
    );
    zip.file(filename, entry.blob);
  }

  return zip.generateAsync({ type: "blob" });
}

export async function createResultsZip(
  jobs: ImageJob[],
  format: OutputFormat
): Promise<Blob> {
  const entries: ZipExportEntry[] = [];
  for (const job of jobs) {
    const blob = job.resultBlob ?? job.cutoutBlob;
    if (job.status !== "done" || !blob) continue;
    entries.push({
      name: job.name,
      blob,
      format: resolveBlobFormat(blob, format),
      suffix: "_no_bg",
    });
  }
  return createToolZip(entries, "_no_bg", format);
}
