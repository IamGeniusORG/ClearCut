import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import {
  buildFixedChunkGroups,
  isEncryptedPdfError,
  parsePageRangeGroups,
  resolveScopeIndices,
} from "../../core/dist/index.js";
import { getNodeQpdf } from "./drivers-node.js";
import { CliError, EXIT_PASSWORD, EXIT_USAGE } from "./types.js";

function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return { r: 0, g: 0, b: 0 };
  return {
    r: Number.parseInt(full.slice(0, 2), 16) / 255,
    g: Number.parseInt(full.slice(2, 4), 16) / 255,
    b: Number.parseInt(full.slice(4, 6), 16) / 255,
  };
}

function stripQpdfInputPrefix(msg: string): string {
  return msg.replace(/^(?:in|input)\.pdf:\s*/gi, "");
}

function wrapPdfLoadError(err: unknown): never {
  if (isEncryptedPdfError(err)) {
    throw new CliError(
      "PDF is password-protected. Run `clearcut pdf unlock` with the valid password first.",
      EXIT_PASSWORD
    );
  }
  throw err;
}

export async function opMerge(inputs: Uint8Array[]): Promise<{ bytes: Uint8Array; pages: number }> {
  if (inputs.length < 2) {
    throw new CliError("merge requires at least 2 input PDF files.", EXIT_USAGE);
  }
  const merged = await PDFDocument.create();
  let pages = 0;
  for (const bytes of inputs) {
    const src = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) {
      merged.addPage(p);
      pages += 1;
    }
  }
  return { bytes: await merged.save(), pages };
}

export async function opSplit(
  bytes: Uint8Array,
  opts: { mode: "ranges" | "every" | "extract-all"; ranges?: string; every?: number }
): Promise<Array<{ suffix: string; bytes: Uint8Array; pages: number }>> {
  const src = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const total = src.getPageCount();
  let groups: number[][];
  if (opts.mode === "extract-all") {
    groups = Array.from({ length: total }, (_, i) => [i]);
  } else if (opts.mode === "every") {
    const step = Math.max(1, Math.floor(opts.every ?? 1));
    groups = buildFixedChunkGroups(total, step);
  } else {
    const parsed = parsePageRangeGroups(opts.ranges ?? "", total);
    if (parsed.error) throw new CliError(parsed.error, EXIT_USAGE);
    groups = parsed.groups;
  }

  const out: Array<{ suffix: string; bytes: Uint8Array; pages: number }> = [];
  for (let i = 0; i < groups.length; i += 1) {
    const indices = groups[i];
    const part = await PDFDocument.create();
    const copied = await part.copyPages(src, indices);
    for (const p of copied) part.addPage(p);
    const suffix =
      opts.mode === "extract-all"
        ? `_p${indices[0] + 1}`
        : groups.length === 1
          ? "_split"
          : `_part_${i + 1}`;
    out.push({ suffix, bytes: await part.save(), pages: indices.length });
  }
  return out;
}

export async function opOrganize(
  bytes: Uint8Array,
  orderExpr: string
): Promise<{ bytes: Uint8Array; pages: number }> {
  const src = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const total = src.getPageCount();
  const parsed = parsePageRangeGroups(orderExpr, total);
  if (parsed.error) throw new CliError(parsed.error, EXIT_USAGE);
  const indices = parsed.groups.flat();
  if (indices.length === 0) throw new CliError("No pages selected.", EXIT_USAGE);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  for (const p of copied) out.addPage(p);
  return { bytes: await out.save(), pages: indices.length };
}

export async function opRotate(
  bytes: Uint8Array,
  opts: { angle: 90 | 180 | 270; scope: "all" | "odd" | "even" | "custom"; custom?: string }
): Promise<{ bytes: Uint8Array; pages: number; rotated: number }> {
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(pages.length, opts.scope, opts.custom);
  if (error) throw new CliError(error, EXIT_USAGE);
  for (const idx of indices) {
    const page = pages[idx];
    const next = (((page.getRotation().angle + opts.angle) % 360) + 360) % 360;
    page.setRotation(degrees(next));
  }
  return { bytes: await doc.save(), pages: pages.length, rotated: indices.length };
}

export async function opPageNumbers(
  bytes: Uint8Array,
  opts: {
    position: "bottom-center" | "bottom-left" | "bottom-right" | "top-center" | "top-left" | "top-right";
    start: number;
    size: number;
    margin: number;
    prefix: string;
    suffix: string;
    color: string;
  }
): Promise<{ bytes: Uint8Array; pages: number }> {
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const c = hexToRgb01(opts.color);
  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const label = `${opts.prefix}${opts.start + idx}${opts.suffix}`;
    const textWidth = font.widthOfTextAtSize(label, opts.size);
    const x = opts.position.endsWith("left")
      ? opts.margin
      : opts.position.endsWith("right")
        ? Math.max(opts.margin, width - opts.margin - textWidth)
        : (width - textWidth) / 2;
    const y = opts.position.startsWith("top")
      ? height - opts.margin - opts.size
      : opts.margin;
    page.drawText(label, { x, y, size: opts.size, font, color: rgb(c.r, c.g, c.b) });
  });
  return { bytes: await doc.save(), pages: pages.length };
}

export async function opWatermark(
  bytes: Uint8Array,
  opts: {
    text: string;
    opacity: number;
    rotation: number;
    size: number;
    color: string;
    scope: "all" | "odd" | "even" | "first" | "custom";
    custom?: string;
  }
): Promise<{ bytes: Uint8Array; pages: number }> {
  if (!opts.text.trim()) throw new CliError("Watermark --text cannot be empty.", EXIT_USAGE);
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(pages.length, opts.scope, opts.custom);
  if (error) throw new CliError(error, EXIT_USAGE);
  const c = hexToRgb01(opts.color);
  const opacity = Math.min(1, Math.max(0.05, opts.opacity));
  for (const idx of indices) {
    const page = pages[idx];
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(opts.text, opts.size);
    page.drawText(opts.text, {
      x: width / 2 - tw / 2,
      y: height / 2,
      size: opts.size,
      font,
      color: rgb(c.r, c.g, c.b),
      opacity,
      rotate: degrees(opts.rotation),
    });
  }
  return { bytes: await doc.save(), pages: pages.length };
}

export async function opCrop(
  bytes: Uint8Array,
  opts: { top: number; right: number; bottom: number; left: number; scope: "all" | "odd" | "even" | "custom"; custom?: string }
): Promise<{ bytes: Uint8Array; pages: number; cropped: number }> {
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const pages = doc.getPages();
  const { indices, error } = resolveScopeIndices(pages.length, opts.scope, opts.custom);
  if (error) throw new CliError(error, EXIT_USAGE);
  for (const idx of indices) {
    const page = pages[idx];
    const { x, y, width, height } = page.getMediaBox();
    const nextW = Math.max(10, width - opts.left - opts.right);
    const nextH = Math.max(10, height - opts.top - opts.bottom);
    page.setCropBox(x + opts.left, y + opts.bottom, nextW, nextH);
    page.setMediaBox(x + opts.left, y + opts.bottom, nextW, nextH);
  }
  return { bytes: await doc.save(), pages: pages.length, cropped: indices.length };
}

export async function opJpgToPdf(
  items: Array<{ path: string; bytes: Uint8Array }>,
  opts: { pageSize: "fit" | "a4" | "letter"; margin: number }
): Promise<{ bytes: Uint8Array; pages: number }> {
  if (items.length === 0) throw new CliError("Provide at least one JPG or PNG image.", EXIT_USAGE);
  const doc = await PDFDocument.create();
  for (const item of items) {
    const isPng =
      item.bytes[0] === 0x89 && item.bytes[1] === 0x50 && item.bytes[2] === 0x4e && item.bytes[3] === 0x47;
    const img = isPng ? await doc.embedPng(item.bytes) : await doc.embedJpg(item.bytes);
    const pageW = opts.pageSize === "a4" ? 595.28 : opts.pageSize === "letter" ? 612 : img.width + opts.margin * 2;
    const pageH = opts.pageSize === "a4" ? 841.89 : opts.pageSize === "letter" ? 792 : img.height + opts.margin * 2;
    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(1, pageW - opts.margin * 2);
    const availH = Math.max(1, pageH - opts.margin * 2);
    const scale = Math.min(availW / img.width, availH / img.height, 1);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    page.drawImage(img, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }
  return { bytes: await doc.save(), pages: items.length };
}

export async function opCompressLossless(
  bytes: Uint8Array
): Promise<{ bytes: Uint8Array; originalBytes: number; keptOriginal: boolean; warnings: string[] }> {
  const qpdf = await getNodeQpdf();
  const warnings: string[] = [];
  const res = await qpdf.run(
    [
      "--object-streams=generate",
      "--recompress-flate",
      "--compression-level=9",
      "input.pdf",
      "output.pdf",
    ],
    { files: { "input.pdf": bytes } }
  );
  if (res.stderr.trim()) warnings.push(stripQpdfInputPrefix(res.stderr.trim()));
  const out = res.files["output.pdf"];
  if (!out) {
    throw new CliError("qpdf did not produce compressed output.", 1);
  }
  if (out.byteLength >= bytes.byteLength) {
    warnings.push("Output was not smaller than original; kept original bytes.");
    return { bytes, originalBytes: bytes.byteLength, keptOriginal: true, warnings };
  }
  return {
    bytes: new Uint8Array(out),
    originalBytes: bytes.byteLength,
    keptOriginal: false,
    warnings,
  };
}

export async function opRepair(
  bytes: Uint8Array
): Promise<{ bytes: Uint8Array; engine: "qpdf" | "pdf-lib"; warnings: string[] }> {
  const warnings: string[] = [];
  try {
    const qpdf = await getNodeQpdf();
    const res = await qpdf.run(
      ["--linearize", "--object-streams=generate", "input.pdf", "repaired.pdf"],
      { files: { "input.pdf": bytes } }
    );
    if (res.stderr.trim()) warnings.push(stripQpdfInputPrefix(res.stderr.trim()));
    const out = res.files["repaired.pdf"];
    if (out && out.byteLength > 0) {
      return { bytes: new Uint8Array(out), engine: "qpdf", warnings };
    }
  } catch (err) {
    warnings.push(
      `qpdf failed (${stripQpdfInputPrefix(err instanceof Error ? err.message : String(err))}); fell back to pdf-lib.`
    );
  }
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return { bytes: await doc.save(), engine: "pdf-lib", warnings };
}

export async function opProtect(
  bytes: Uint8Array,
  opts: { userPassword: string; ownerPassword?: string; bits: 256 | 128 }
): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  if (!opts.userPassword) {
    throw new CliError(
      "Password required. Use --password-env <VAR>, --password-stdin, or --password <pw>.",
      EXIT_PASSWORD
    );
  }
  const qpdf = await getNodeQpdf();
  const { output, warnings } = await qpdf.encrypt(bytes, {
    userPassword: opts.userPassword,
    ownerPassword: opts.ownerPassword?.trim() || opts.userPassword,
    bits: opts.bits,
    allow: { print: true, modify: false, extract: false, annotate: false },
  });
  return { bytes: new Uint8Array(output), warnings: warnings.map(stripQpdfInputPrefix) };
}

export async function opUnlock(
  bytes: Uint8Array,
  password: string
): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  const qpdf = await getNodeQpdf();
  try {
    const { output, warnings } = await qpdf.decrypt(bytes, { password });
    return { bytes: new Uint8Array(output), warnings: warnings.map(stripQpdfInputPrefix) };
  } catch (err) {
    const msg = stripQpdfInputPrefix(err instanceof Error ? err.message : "Decryption failed.");
    throw new CliError(msg, EXIT_PASSWORD);
  }
}

export async function opPdfToPdfa(
  bytes: Uint8Array,
  part: "1b" | "2b" | "3b",
  title?: string
): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  if (title) doc.setTitle(title);
  doc.setProducer(`ClearCut PDF/A-${part} Prep`);
  doc.setCreator("ClearCut CLI");
  doc.setModificationDate(new Date());
  const prepared = await doc.save();
  const warnings = [
    `Archival metadata prep + linearization only (PDF/A-${part}); strict ISO 19005 conformance requires external Ghostscript/veraPDF validation.`,
  ];
  try {
    const qpdf = await getNodeQpdf();
    const res = await qpdf.run(["--linearize", "input.pdf", "pdfa.pdf"], {
      files: { "input.pdf": prepared },
    });
    const out = res.files["pdfa.pdf"];
    if (out) return { bytes: new Uint8Array(out), warnings };
  } catch (err) {
    warnings.push(`Linearization skipped: ${stripQpdfInputPrefix(err instanceof Error ? err.message : String(err))}`);
  }
  return { bytes: prepared, warnings };
}

export async function opForms(
  bytes: Uint8Array,
  opts: { fieldsJson?: string; flatten: boolean }
): Promise<{ bytes?: Uint8Array; fieldNames: Array<{ name: string; type: string }> }> {
  const doc = await PDFDocument.load(bytes).catch(wrapPdfLoadError);
  const form = doc.getForm();
  const fieldNames = form.getFields().map((f) => ({ name: f.getName(), type: f.constructor.name }));
  if (!opts.fieldsJson && !opts.flatten) {
    return { fieldNames };
  }
  if (opts.fieldsJson) {
    let entries: Record<string, string | boolean>;
    try {
      entries = JSON.parse(opts.fieldsJson) as Record<string, string | boolean>;
    } catch {
      throw new CliError("--fields must be valid JSON object, e.g. '{\"Name\":\"Ada\"}'.", EXIT_USAGE);
    }
    for (const [k, v] of Object.entries(entries)) {
      const field = form.getField(k);
      if (typeof v === "boolean" && "check" in field && "uncheck" in field) {
        const cb = field as { check: () => void; uncheck: () => void };
        if (v) cb.check();
        else cb.uncheck();
      } else if ("setText" in field) {
        (field as { setText: (t: string) => void }).setText(String(v));
      }
    }
  }
  if (opts.flatten) form.flatten();
  return { bytes: await doc.save(), fieldNames };
}
