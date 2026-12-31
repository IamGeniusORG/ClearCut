import { optimize } from "svgo";

export interface SvgCompressResult {
  bytes: Uint8Array;
  originalBytes: number;
  keptOriginal: boolean;
  warnings: string[];
}

function ensureViewBox(originalSvg: string, optimizedSvg: string): string {
  const viewBoxMatch = originalSvg.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (!viewBoxMatch) return optimizedSvg;
  if (/\bviewBox\s*=/i.test(optimizedSvg)) return optimizedSvg;
  return optimizedSvg.replace(
    /<svg\b([^>]*)>/i,
    `<svg$1 viewBox="${viewBoxMatch[1]}">`
  );
}

/**
 * Pure Node SVG compression via SVGO preserving `viewBox` for scalable rendering.
 * Never silently replaces input with a larger output.
 */
export function opCompressSvg(input: Uint8Array): SvgCompressResult {
  const original = new TextDecoder().decode(input);
  const res = optimize(original, {
    multipass: true,
    plugins: ["preset-default"],
  });
  const preserved = ensureViewBox(original, res.data);
  const encoded = new TextEncoder().encode(preserved);
  if (encoded.byteLength >= input.byteLength) {
    return {
      bytes: input,
      originalBytes: input.byteLength,
      keptOriginal: true,
      warnings: ["Optimized SVG was not smaller than original; kept original bytes."],
    };
  }
  return {
    bytes: encoded,
    originalBytes: input.byteLength,
    keptOriginal: false,
    warnings: [],
  };
}
