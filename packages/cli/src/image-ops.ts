import { optimize } from "svgo";
import { CliError, EXIT_MISSING_PACK, EXIT_USAGE } from "./types.js";

const WEB_BASE = "https://clearcut-khaki.vercel.app";

export interface ImageOpResult {
  bytes: Uint8Array;
  originalBytes: number;
  ext: string;
  keptOriginal?: boolean;
  warnings: string[];
  note?: string;
}

export type SvgCompressResult = ImageOpResult;

type SharpFactory = typeof import("sharp")["default"];

async function loadSharp(toolLabel: string): Promise<SharpFactory> {
  try {
    const mod = await import("sharp");
    return (mod.default ?? mod) as unknown as SharpFactory;
  } catch {
    throw new CliError(
      `Optional raster engine "sharp" is not installed (needed for "image ${toolLabel}"). Install it with: npm install sharp — or use ${WEB_BASE}/image`,
      EXIT_MISSING_PACK
    );
  }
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

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeExt(raw: string): string {
  const clean = raw.replace(/^\./, "").toLowerCase();
  if (clean === "jpeg") return "jpg";
  return clean || "png";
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
      ext: "svg",
      keptOriginal: true,
      warnings: ["Optimized SVG was not smaller than original; kept original bytes."],
    };
  }
  return {
    bytes: encoded,
    originalBytes: input.byteLength,
    ext: "svg",
    keptOriginal: false,
    warnings: [],
  };
}

export async function opCompressImage(
  input: Uint8Array,
  inputExt: string,
  opts: { quality?: number } = {}
): Promise<ImageOpResult> {
  const ext = normalizeExt(inputExt);
  if (ext === "svg") {
    return opCompressSvg(input);
  }
  const sharp = await loadSharp("compress");
  const quality = Math.max(10, Math.min(100, Math.round(opts.quality ?? 80)));
  let pipeline = sharp(Buffer.from(input));
  let outExt = ext;

  if (ext === "jpg") {
    pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    outExt = "jpg";
  } else if (ext === "webp") {
    pipeline = pipeline.webp({ quality });
    outExt = "webp";
  } else if (ext === "png") {
    pipeline = pipeline.png({
      compressionLevel: 9,
      effort: 9,
      palette: quality < 100,
      quality,
    });
    outExt = "png";
  } else if (ext === "gif") {
    pipeline = pipeline.gif({ effort: 7 });
    outExt = "gif";
  } else if (ext === "avif") {
    pipeline = pipeline.avif({ quality });
    outExt = "avif";
  } else {
    pipeline = pipeline.webp({ quality });
    outExt = "webp";
  }

  const outBuf = await pipeline.toBuffer();
  if (outBuf.byteLength >= input.byteLength) {
    return {
      bytes: input,
      originalBytes: input.byteLength,
      ext,
      keptOriginal: true,
      warnings: ["Compressed output was not smaller than original; kept original bytes."],
    };
  }
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: outExt,
    keptOriginal: false,
    warnings: [],
  };
}

export async function opResizeImage(
  input: Uint8Array,
  inputExt: string,
  opts: { width?: number; height?: number; percent?: number; fit?: string }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("resize");
  const meta = await sharp(Buffer.from(input)).metadata();
  const srcW = meta.width ?? 0;
  const srcH = meta.height ?? 0;

  let targetW = opts.width ? Math.round(opts.width) : undefined;
  let targetH = opts.height ? Math.round(opts.height) : undefined;

  if (opts.percent !== undefined) {
    const pct = opts.percent;
    if (pct <= 0 || pct > 1000) {
      throw new CliError("--percent must be between 1 and 1000.", EXIT_USAGE);
    }
    if (!srcW || !srcH) {
      throw new CliError("Could not read source dimensions for percentage resize.", EXIT_USAGE);
    }
    targetW = Math.max(1, Math.round((srcW * pct) / 100));
    targetH = Math.max(1, Math.round((srcH * pct) / 100));
  }

  if (!targetW && !targetH) {
    throw new CliError("Provide --width, --height, or --percent for image resize.", EXIT_USAGE);
  }

  const allowedFits = new Set(["cover", "contain", "fill", "inside", "outside"]);
  const fit = opts.fit && allowedFits.has(opts.fit) ? (opts.fit as "inside") : "inside";
  const outBuf = await sharp(Buffer.from(input))
    .resize({
      width: targetW,
      height: targetH,
      fit,
      withoutEnlargement: fit === "inside" && opts.percent === undefined,
    })
    .toBuffer();

  const outMeta = await sharp(outBuf).metadata();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: `${outMeta.width ?? "?"}x${outMeta.height ?? "?"}`,
  };
}

function parseAspectRatio(raw: string): number | null {
  const m = raw.trim().match(/^(\d+(?:\.\d+)?)\s*[:/xX]\s*(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  return a / b;
}

export async function opCropImage(
  input: Uint8Array,
  inputExt: string,
  opts: { left?: number; top?: number; width?: number; height?: number; aspect?: string }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("crop");
  const meta = await sharp(Buffer.from(input)).metadata();
  const srcW = meta.width ?? 0;
  const srcH = meta.height ?? 0;
  if (!srcW || !srcH) {
    throw new CliError("Could not read image dimensions for crop.", EXIT_USAGE);
  }

  let left = Math.max(0, Math.round(opts.left ?? 0));
  let top = Math.max(0, Math.round(opts.top ?? 0));
  let width = opts.width ? Math.round(opts.width) : srcW - left;
  let height = opts.height ? Math.round(opts.height) : srcH - top;

  if (opts.aspect) {
    const ratio = parseAspectRatio(opts.aspect);
    if (!ratio) {
      throw new CliError(`Invalid --aspect value "${opts.aspect}". Use e.g. 1:1, 16:9, or 4:5.`, EXIT_USAGE);
    }
    if (srcW / srcH > ratio) {
      height = srcH;
      width = Math.max(1, Math.round(srcH * ratio));
      left = Math.round((srcW - width) / 2);
      top = 0;
    } else {
      width = srcW;
      height = Math.max(1, Math.round(srcW / ratio));
      top = Math.round((srcH - height) / 2);
      left = 0;
    }
  }

  width = Math.max(1, Math.min(width, srcW - left));
  height = Math.max(1, Math.min(height, srcH - top));

  const outBuf = await sharp(Buffer.from(input))
    .extract({ left, top, width, height })
    .toBuffer();

  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: `${width}x${height} @ ${left},${top}`,
  };
}

export async function opRotateImage(
  input: Uint8Array,
  inputExt: string,
  opts: { angle?: number; flipH?: boolean; flipV?: boolean }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("rotate");
  const angle = opts.angle ?? 90;
  let pipeline = sharp(Buffer.from(input)).rotate(angle);
  if (opts.flipH) pipeline = pipeline.flop();
  if (opts.flipV) pipeline = pipeline.flip();
  const outBuf = await pipeline.toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: `${angle}°${opts.flipH ? " flop" : ""}${opts.flipV ? " flip" : ""}`,
  };
}

export async function opConvertToJpg(
  input: Uint8Array,
  opts: { quality?: number; background?: string } = {}
): Promise<ImageOpResult> {
  const sharp = await loadSharp("convert-to-jpg");
  const quality = Math.max(10, Math.min(100, Math.round(opts.quality ?? 85)));
  const background = opts.background ?? "#ffffff";
  const outBuf = await sharp(Buffer.from(input))
    .flatten({ background })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: "jpg",
    warnings: [],
    note: `q=${quality}`,
  };
}

export async function opConvertFromJpg(
  input: Uint8Array,
  opts: { format?: string; quality?: number } = {}
): Promise<ImageOpResult> {
  const sharp = await loadSharp("convert-from-jpg");
  const fmt = normalizeExt(opts.format ?? "webp");
  const quality = Math.max(10, Math.min(100, Math.round(opts.quality ?? 85)));
  let pipeline = sharp(Buffer.from(input));

  if (fmt === "png") pipeline = pipeline.png({ compressionLevel: 9 });
  else if (fmt === "webp") pipeline = pipeline.webp({ quality });
  else if (fmt === "gif") pipeline = pipeline.gif({ effort: 7 });
  else if (fmt === "avif") pipeline = pipeline.avif({ quality });
  else if (fmt === "tiff") pipeline = pipeline.tiff({ quality });
  else {
    throw new CliError(`Unsupported target format "${fmt}". Use png, webp, gif, avif, or tiff.`, EXIT_USAGE);
  }

  const outBuf = await pipeline.toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: fmt,
    warnings: [],
    note: fmt.toUpperCase(),
  };
}

export async function opWatermarkImage(
  input: Uint8Array,
  inputExt: string,
  opts: {
    text?: string;
    logoBytes?: Uint8Array;
    opacity?: number;
    position?: string;
    size?: number;
    color?: string;
  }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("watermark");
  const meta = await sharp(Buffer.from(input)).metadata();
  const w = meta.width ?? 800;
  const h = meta.height ?? 600;
  const opacity = Math.max(0.05, Math.min(1, opts.opacity ?? 0.35));
  const position = (opts.position ?? "bottom-right").toLowerCase();

  if (opts.logoBytes) {
    const logoTargetW = Math.max(24, Math.round(w * 0.2));
    const logoPng = await sharp(Buffer.from(opts.logoBytes))
      .resize({ width: logoTargetW, withoutEnlargement: true })
      .ensureAlpha(opacity)
      .png()
      .toBuffer();
    const gravityMap: Record<string, string> = {
      center: "center",
      "top-left": "northwest",
      "top-right": "northeast",
      "bottom-left": "southwest",
      "bottom-right": "southeast",
    };
    const outBuf = await sharp(Buffer.from(input))
      .composite([{ input: logoPng, gravity: (gravityMap[position] ?? "southeast") as "southeast" }])
      .toBuffer();
    return {
      bytes: new Uint8Array(outBuf),
      originalBytes: input.byteLength,
      ext: normalizeExt(inputExt),
      warnings: [],
      note: "logo watermark",
    };
  }

  const text = escapeXml(opts.text ?? "CONFIDENTIAL");
  const fontSize = Math.max(12, Math.round(opts.size ?? Math.max(18, w * 0.05)));
  const color = opts.color ?? "#ffffff";
  const pad = Math.max(16, Math.round(fontSize * 0.6));

  let body = "";
  if (position === "tiled") {
    const stepX = Math.max(fontSize * 6, 180);
    const stepY = Math.max(fontSize * 4, 120);
    const labels: string[] = [];
    for (let y = 0; y <= h + stepY; y += stepY) {
      for (let x = -stepX; x <= w + stepX; x += stepX) {
        labels.push(
          `<text x="${x}" y="${y}" transform="rotate(-30 ${x} ${y})" font-family="Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="${color}" fill-opacity="${opacity}">${text}</text>`
        );
      }
    }
    body = labels.join("");
  } else {
    let x = w - pad;
    let y = h - pad;
    let anchor = "end";
    if (position === "center") {
      x = w / 2;
      y = h / 2 + fontSize * 0.35;
      anchor = "middle";
    } else if (position === "top-left") {
      x = pad;
      y = pad + fontSize;
      anchor = "start";
    } else if (position === "top-right") {
      x = w - pad;
      y = pad + fontSize;
      anchor = "end";
    } else if (position === "bottom-left") {
      x = pad;
      y = h - pad;
      anchor = "start";
    }
    body = `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="${color}" fill-opacity="${opacity}" stroke="#000000" stroke-opacity="${opacity * 0.5}" stroke-width="${Math.max(1, fontSize * 0.04)}">${text}</text>`;
  }

  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
  const outBuf = await sharp(Buffer.from(input)).composite([{ input: svg }]).toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: `text watermark (${position})`,
  };
}

export async function opMemeImage(
  input: Uint8Array,
  inputExt: string,
  opts: { top?: string; bottom?: string }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("meme");
  const meta = await sharp(Buffer.from(input)).metadata();
  const w = meta.width ?? 800;
  const h = meta.height ?? 600;
  const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.095));
  const strokeW = Math.max(2, Math.round(fontSize * 0.08));
  const topText = (opts.top ?? "").toUpperCase();
  const bottomText = (opts.bottom ?? "").toUpperCase();

  const parts: string[] = [];
  if (topText) {
    parts.push(
      `<text x="${w / 2}" y="${fontSize + 14}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="${fontSize}" fill="#ffffff" stroke="#000000" stroke-width="${strokeW}" paint-order="stroke">${escapeXml(topText)}</text>`
    );
  }
  if (bottomText) {
    parts.push(
      `<text x="${w / 2}" y="${h - 20}" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="${fontSize}" fill="#ffffff" stroke="#000000" stroke-width="${strokeW}" paint-order="stroke">${escapeXml(bottomText)}</text>`
    );
  }

  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${parts.join("")}</svg>`);
  const outBuf = await sharp(Buffer.from(input)).composite([{ input: svg }]).toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: "meme captioned",
  };
}

export async function opEditImage(
  input: Uint8Array,
  inputExt: string,
  opts: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    grayscale?: boolean;
    blur?: number;
    sharpen?: number;
  }
): Promise<ImageOpResult> {
  const sharp = await loadSharp("editor");
  let pipeline = sharp(Buffer.from(input));
  const applied: string[] = [];

  if (opts.brightness !== undefined || opts.saturation !== undefined) {
    pipeline = pipeline.modulate({
      brightness: opts.brightness ?? 1,
      saturation: opts.saturation ?? 1,
    });
    if (opts.brightness !== undefined) applied.push(`brightness=${opts.brightness}`);
    if (opts.saturation !== undefined) applied.push(`saturation=${opts.saturation}`);
  }
  if (opts.contrast !== undefined) {
    const c = Math.max(0.1, Math.min(5, opts.contrast));
    const offset = 128 * (1 - c);
    pipeline = pipeline.linear(c, offset);
    applied.push(`contrast=${c}`);
  }
  if (opts.grayscale) {
    pipeline = pipeline.grayscale();
    applied.push("grayscale");
  }
  if (opts.blur !== undefined && opts.blur > 0) {
    pipeline = pipeline.blur(Math.max(0.3, Math.min(50, opts.blur)));
    applied.push(`blur=${opts.blur}`);
  }
  if (opts.sharpen !== undefined && opts.sharpen > 0) {
    pipeline = pipeline.sharpen({ sigma: Math.max(0.5, Math.min(10, opts.sharpen)) });
    applied.push(`sharpen=${opts.sharpen}`);
  }

  const outBuf = await pipeline.toBuffer();
  return {
    bytes: new Uint8Array(outBuf),
    originalBytes: input.byteLength,
    ext: normalizeExt(inputExt),
    warnings: [],
    note: applied.length > 0 ? applied.join(", ") : "no adjustments",
  };
}
