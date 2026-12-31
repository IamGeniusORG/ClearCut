/**
 * Shared filename suffix deduplication, safe URL checks, and error classification.
 * Pure TypeScript — safe in both browser and Node.js runtimes.
 */

export const KNOWN_CLEARCUT_SUFFIXES = [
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
  "_merged",
  "_split",
  "_organized",
  "_numbered",
  "_images",
  "_page",
  "_pages",
  "_repaired",
  "_signed",
  "_redacted",
  "_filled",
  "_protected",
  "_unlocked",
  "_ocr",
  "_pdfa",
  "_summary",
  "_translated",
  "_workflow",
  "_clearcut",
] as const;

export function stripKnownSuffix(stem: string): string {
  const lower = stem.toLowerCase();
  for (const suffix of KNOWN_CLEARCUT_SUFFIXES) {
    const re = new RegExp(`${suffix}(?:_\\d+(?:-\\d+)?|_[a-z]{2,5})?$`, "i");
    if (re.test(lower)) {
      return stem.replace(re, "");
    }
  }
  return stem;
}

export function buildOutputFilename(
  originalName: string,
  suffix = "_clearcut",
  ext?: string
): string {
  const lastSep = Math.max(originalName.lastIndexOf("/"), originalName.lastIndexOf("\\"));
  const base = lastSep >= 0 ? originalName.slice(lastSep + 1) : originalName;
  const dot = base.lastIndexOf(".");
  const rawStem = dot > 0 ? base.slice(0, dot) : base;
  const originalExt = dot > 0 ? base.slice(dot + 1) : "";
  const cleanStem = stripKnownSuffix(rawStem) || rawStem || "output";
  const finalExt = (ext ?? originalExt).replace(/^\./, "");
  return finalExt ? `${cleanStem}${suffix}.${finalExt}` : `${cleanStem}${suffix}`;
}

export function validateOptInEndpointUrl(endpointUrl: string): string {
  const trimmed = endpointUrl.trim().replace(/\/+$/, "");
  const match = trimmed.match(/^(https?):\/\/([^/:?#@]+)(?::\d+)?(?:[/?#].*)?$/i);
  if (!match) {
    throw new Error("Invalid API endpoint URL. Use https://... (or http://localhost).");
  }
  const protocol = match[1].toLowerCase();
  const hostname = match[2].toLowerCase();
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  if (protocol !== "https" && !(protocol === "http" && isLocal)) {
    throw new Error("API endpoint must use HTTPS (or HTTP only for localhost).");
  }
  return trimmed;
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
