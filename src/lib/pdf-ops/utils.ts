import JSZip from "jszip";

const KNOWN_PDF_SUFFIXES = [
  "_merged",
  "_split",
  "_organized",
  "_rotated",
  "_numbered",
  "_watermarked",
  "_images",
  "_page",
  "_cropped",
  "_compressed",
  "_repaired",
  "_signed",
  "_edited",
  "_redacted",
  "_filled",
  "_clearcut",
];

export function stripPdfSuffix(stem: string): string {
  const lower = stem.toLowerCase();
  for (const suffix of KNOWN_PDF_SUFFIXES) {
    const re = new RegExp(`${suffix}(?:_\\d+(?:-\\d+)?)?$`, "i");
    if (re.test(lower)) {
      return stem.replace(re, "");
    }
  }
  return stem;
}

export function buildPdfFilename(
  originalName: string,
  suffix = "_clearcut",
  ext = "pdf"
): string {
  const dotIndex = originalName.lastIndexOf(".");
  const rawStem = dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName;
  const cleanStem = stripPdfSuffix(rawStem) || rawStem || "document";
  const safeExt = ext.replace(/^\./, "");
  return `${cleanStem}${suffix}.${safeExt}`;
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.trim().replace(/^#/, "");
  const expanded =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: Number.parseInt(expanded.slice(0, 2), 16) / 255,
    g: Number.parseInt(expanded.slice(2, 4), 16) / 255,
    b: Number.parseInt(expanded.slice(4, 6), 16) / 255,
  };
}

export function bytesToBlob(
  bytes: Uint8Array,
  mimeType = "application/pdf"
): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: mimeType });
}

export function isEncryptedPdfError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name : "";
  const msg = error instanceof Error ? error.message : String(error);
  return (
    name === "EncryptedPDFError" ||
    name === "PasswordException" ||
    /encrypted|password/i.test(msg)
  );
}

export function isIncorrectPasswordError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: number }).code;
  return code === 2;
}

export interface PdfZipItem {
  filename: string;
  blob: Blob;
}

export async function createPdfZip(items: PdfZipItem[]): Promise<Blob> {
  const zip = new JSZip();
  const used = new Set<string>();

  for (const item of items) {
    let candidate = item.filename;
    const dot = candidate.lastIndexOf(".");
    const stem = dot > 0 ? candidate.slice(0, dot) : candidate;
    const ext = dot > 0 ? candidate.slice(dot) : "";
    let counter = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${stem}_${counter}${ext}`;
      counter += 1;
    }
    used.add(candidate.toLowerCase());
    zip.file(candidate, item.blob);
  }

  return zip.generateAsync({ type: "blob" });
}
