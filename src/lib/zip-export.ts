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

const KNOWN_CLEARCUT_SUFFIXES = [
  "_no_bg",
  "_compressed",
  "_resized",
  "_rotated",
  "_watermarked",
  "_to_jpg",
  "_from_jpg",
  "_animated",
  "_cropped",
  "_meme",
  "_edited",
  "_html_img",
  "_upscaled",
  "_blurred",
  "_clean",
  "_clearcut",
];

function stripKnownSuffix(stem: string): string {
  const lower = stem.toLowerCase();
  for (const suffix of KNOWN_CLEARCUT_SUFFIXES) {
    // Match exact suffix or suffix with collision counter (e.g. _no_bg_2)
    const re = new RegExp(`${suffix}(?:_\\d+)?$`, "i");
    if (re.test(lower)) {
      return stem.replace(re, "");
    }
  }
  return stem;
}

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
  const rawStem = dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName;
  const cleanStem = stripKnownSuffix(rawStem) || rawStem;
  const ext = getExtensionForMime(format);

  let candidate = `${cleanStem}${suffix}.${ext}`;
  if (!usedNames) {
    return candidate;
  }

  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${cleanStem}${suffix}_${counter}.${ext}`;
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
