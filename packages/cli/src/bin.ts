#!/usr/bin/env node
import { extname, resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import {
  getManifestStats,
  isEncryptedPdfError,
  TOOL_MANIFEST,
} from "../../core/dist/index.js";
import { terminateNodeQpdf } from "./drivers-node.js";
import {
  opCompressImage,
  opCompressSvg,
  opConvertFromJpg,
  opConvertToJpg,
  opCropImage,
  opEditImage,
  opMemeImage,
  opResizeImage,
  opRotateImage,
  opWatermarkImage,
  type ImageOpResult,
} from "./image-ops.js";
import { opPdfRedactRaster, opPdfToJpg, opPdfToPowerpoint } from "./pdf-raster-ops.js";
import {
  assertCanWrite,
  atomicWriteFile,
  getNumberFlag,
  getStringFlag,
  hasFlag,
  parseArgs,
  readInputBytes,
  readPasswordOption,
  resolveOutputPath,
  type ParsedArgs,
} from "./io.js";
import {
  opCompressLossless,
  opCrop,
  opForms,
  opJpgToPdf,
  opMerge,
  opOrganize,
  opPageNumbers,
  opPdfToPdfa,
  opProtect,
  opRepair,
  opRotate,
  opSplit,
  opUnlock,
  opWatermark,
} from "./pdf-core-ops.js";
import {
  callOptInLlm,
  extractPdfPages,
  opExcelToPdf,
  opOcrImageOrPdf,
  opPdfToExcel,
  opPdfToWord,
  opPptToPdf,
  opWordToPdf,
  pagesToMarkdown,
  summarizeLocally,
} from "./pdf-doc-ops.js";
import {
  CliError,
  EXIT_MISSING_PACK,
  EXIT_OK,
  EXIT_PASSWORD,
  EXIT_RUNTIME,
  EXIT_USAGE,
  type CliJsonOutput,
  type CliOutputItem,
} from "./types.js";

const WEB_BASE = "https://clearcut-khaki.vercel.app";

function printRootHelp(): void {
  const stats = getManifestStats();
  process.stdout.write(
    [
      "ClearCut CLI v3.1.0 — Local-first PDF & Image tools for developers and AI agents.",
      `(${stats.cliReady} CLI-ready tools · ${stats.total} total with the web app)`,
      "",
      "Usage:",
      "  clearcut info <file> [--json]",
      "  clearcut list [--ready] [--json]",
      "  clearcut pdf <tool> <inputs...> [options]",
      "  clearcut image <tool> <inputs...> [options]",
      "",
      "PDF tools:",
      "  merge, split, organize, rotate, page-numbers, watermark, crop, jpg-to-pdf,",
      "  compress, repair, protect, unlock, pdf-to-pdfa, forms, pdf-to-markdown,",
      "  pdf-to-word, pdf-to-excel, word-to-pdf, powerpoint-to-pdf, excel-to-pdf,",
      "  pdf-to-jpg*, pdf-to-powerpoint*, redact*, ocr (images + scanned PDFs*),",
      "  summarize, translate, workflow   (*optional @napi-rs/canvas)",
      "",
      "Image tools:",
      "  compress-svg, compress*, resize*, crop*, rotate*, convert-to-jpg*,",
      "  convert-from-jpg*, watermark*, meme*, editor*   (*optional sharp)",
      "",
      "Common options:",
      "  -o, --output <path>        Explicit output file path",
      "  --out-dir <dir>            Output directory (keeps ClearCut suffixes)",
      "  --dry-run                  Print planned output paths without writing",
      "  --overwrite                Allow overwriting an existing output file",
      "  --in-place                 Replace input file (disabled by default)",
      "  --offline                  Block first-run OCR downloads and BYO API calls",
      "  --json                     Emit strict JSON result on stdout",
      "  --password-env <VAR>       Read PDF password from env var",
      "  --password-stdin           Read PDF password from stdin",
      "",
      "Exit codes: 0 ok | 1 runtime | 2 usage | 3 password | 4 missing dep/offline | 5 exists",
      "",
      `Browser app: ${WEB_BASE} (/image · /pdf)`,
      "",
    ].join("\n")
  );
}

function emit(payload: CliJsonOutput, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (!payload.ok) {
    process.stderr.write(`Error: ${payload.error}\n`);
    return;
  }
  for (const out of payload.outputs) {
    const tag = payload.dryRun ? "[dry-run] " : "✓ ";
    const extra = out.pages ? ` · ${out.pages} page(s)` : "";
    const note = out.note ? ` · ${out.note}` : "";
    process.stdout.write(`${tag}${out.path} (${out.bytes} B${extra}${note})\n`);
  }
  if (payload.warnings.length > 0) {
    for (const w of payload.warnings) process.stderr.write(`Warning: ${w}\n`);
  }
  if (payload.data !== undefined && payload.outputs.length === 0) {
    process.stdout.write(`${typeof payload.data === "string" ? payload.data : JSON.stringify(payload.data, null, 2)}\n`);
  }
}

async function handleInfo(args: ParsedArgs, json: boolean, started: number): Promise<CliJsonOutput> {
  const input = args.positionals[1];
  if (!input) throw new CliError("Usage: clearcut info <file>", EXIT_USAGE);
  const bytes = readInputBytes(input);
  const ext = extname(input).toLowerCase();
  const info: Record<string, unknown> = {
    path: resolve(input),
    bytes: bytes.byteLength,
    ext: ext || "unknown",
  };
  if (ext === ".pdf" || new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-") {
    info.mimeType = "application/pdf";
    try {
      const doc = await PDFDocument.load(bytes);
      info.encrypted = false;
      info.pages = doc.getPageCount();
      if (doc.getPageCount() > 0) {
        const { width, height } = doc.getPage(0).getSize();
        info.firstPagePt = { width: Math.round(width), height: Math.round(height) };
      }
      info.title = doc.getTitle() ?? null;
    } catch (err) {
      if (isEncryptedPdfError(err)) {
        info.encrypted = true;
      } else {
        throw err;
      }
    }
  } else if (ext === ".svg") {
    info.mimeType = "image/svg+xml";
  } else if (ext === ".png") {
    info.mimeType = "image/png";
  } else if (ext === ".jpg" || ext === ".jpeg") {
    info.mimeType = "image/jpeg";
  }
  return {
    ok: true,
    command: "info",
    inputs: [resolve(input)],
    outputs: [],
    warnings: [],
    durationMs: Math.round(performance.now() - started),
    data: info,
  };
}

function handleList(args: ParsedArgs, json: boolean, started: number): CliJsonOutput {
  const readyOnly = hasFlag(args, "ready");
  const stats = getManifestStats();
  const filtered = readyOnly
    ? TOOL_MANIFEST.filter((t) => Boolean(t.cliCommand || t.cliPartialCommand))
    : TOOL_MANIFEST;

  if (!json) {
    const pdfCli = TOOL_MANIFEST.filter((t) => t.suite === "pdf" && t.cliCommand).map((t) =>
      t.cliCommand!.replace(/^pdf /, "")
    );
    const imgCli = TOOL_MANIFEST.filter((t) => t.suite === "image" && (t.cliCommand || t.cliPartialCommand)).map((t) =>
      (t.cliCommand ?? t.cliPartialCommand!).replace(/^image /, "")
    );
    const lines = [
      `ClearCut CLI v3.1.0 (${filtered.length}/${stats.total} tools shown${readyOnly ? ", --ready" : ""})`,
      "",
      `PDF (${pdfCli.length}): ${pdfCli.slice(0, 14).join(", ")}`,
      pdfCli.length > 14 ? `         ${pdfCli.slice(14).join(", ")}` : "",
      `Image (${imgCli.length}): ${imgCli.join(", ")}`,
      ...(readyOnly
        ? []
        : [
            "",
            "Web / AI only: sign, edit, compare, scan, html-to-pdf, html-to-image,",
            "               upscale, remove-background, blur-face, remove-watermark",
          ]),
      "",
      "Tip: Use `clearcut list --json` for full machine-readable metadata.",
      `App: ${WEB_BASE} (/image · /pdf)`,
    ].filter((l, i, arr) => !(l === "" && arr[i - 1] === ""));
    return {
      ok: true,
      command: "list",
      inputs: [],
      outputs: [],
      warnings: [],
      durationMs: Math.round(performance.now() - started),
      data: lines.join("\n"),
    };
  }

  return {
    ok: true,
    command: "list",
    inputs: [],
    outputs: [],
    warnings: [],
    durationMs: Math.round(performance.now() - started),
    data: {
      stats,
      tools: filtered.map((t) => ({
        id: t.id,
        suite: t.suite,
        name: t.name,
        cliCommand: t.cliCommand ?? t.cliPartialCommand ?? null,
        tier: t.tier,
        requiresNetwork: t.requiresNetwork,
        defaultSuffix: t.defaultSuffix,
        webUrl: `${WEB_BASE}${t.webRoute}`,
      })),
    },
  };
}

function writeOrPreview(
  targetPath: string,
  bytes: Uint8Array,
  opts: { overwrite: boolean; inPlace: boolean; dryRun: boolean },
  meta?: { pages?: number; note?: string }
): CliOutputItem {
  assertCanWrite(targetPath, opts);
  if (!opts.dryRun) atomicWriteFile(targetPath, bytes);
  return { path: targetPath, bytes: bytes.byteLength, ...meta };
}

async function handlePdfTool(
  tool: string,
  inputs: string[],
  args: ParsedArgs,
  started: number
): Promise<CliJsonOutput> {
  const dryRun = hasFlag(args, "dry-run");
  const overwrite = hasFlag(args, "overwrite");
  const inPlace = hasFlag(args, "in-place");
  const offline = hasFlag(args, "offline");
  const explicitOutput = getStringFlag(args, "output", "o");
  const outDir = getStringFlag(args, "out-dir");
  const writeOpts = { overwrite, inPlace, dryRun };
  const pathOpts = { explicitOutput, outDir, inPlace };
  const warnings: string[] = [];

  if (["sign", "edit", "compare", "scan", "html-to-pdf"].includes(tool)) {
    throw new CliError(
      `Tool "pdf ${tool}" requires an interactive browser UI. Open ${WEB_BASE}/pdf/${tool}`,
      EXIT_MISSING_PACK
    );
  }

  if (inputs.length === 0) {
    throw new CliError(`Usage: clearcut pdf ${tool} <input...> [options]`, EXIT_USAGE);
  }

  const first = inputs[0];
  const outputs: CliOutputItem[] = [];
  let data: unknown;

  switch (tool) {
    case "merge": {
      const target = resolveOutputPath(first, "_merged", "pdf", pathOpts);
      assertCanWrite(target, writeOpts);
      const res = await opMerge(inputs.map(readInputBytes));
      outputs.push(writeOrPreview(target, res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "split": {
      const mode = (getStringFlag(args, "mode") ?? (getStringFlag(args, "every") ? "every" : "ranges")) as "ranges" | "every" | "extract-all";
      const parts = await opSplit(readInputBytes(first), {
        mode,
        ranges: getStringFlag(args, "ranges"),
        every: getNumberFlag(args, "every", 1),
      });
      for (const p of parts) {
        const target = resolveOutputPath(first, p.suffix, "pdf", { outDir });
        outputs.push(writeOrPreview(target, p.bytes, writeOpts, { pages: p.pages }));
      }
      break;
    }
    case "organize": {
      const order = getStringFlag(args, "order", "ranges");
      if (!order) throw new CliError("Provide --order \"3, 1-2\" for organize.", EXIT_USAGE);
      const res = await opOrganize(readInputBytes(first), order);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_organized", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "rotate": {
      const angle = getNumberFlag(args, "angle", 90);
      if (![90, 180, 270].includes(angle)) throw new CliError("--angle must be 90, 180, or 270.", EXIT_USAGE);
      const scope = (getStringFlag(args, "scope") ?? "all") as "all" | "odd" | "even" | "custom";
      const res = await opRotate(readInputBytes(first), {
        angle: angle as 90 | 180 | 270,
        scope,
        custom: getStringFlag(args, "pages", "ranges"),
      });
      outputs.push(writeOrPreview(resolveOutputPath(first, "_rotated", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages, note: `${res.rotated} rotated` }));
      break;
    }
    case "page-numbers": {
      const res = await opPageNumbers(readInputBytes(first), {
        position: (getStringFlag(args, "position") ?? "bottom-center") as "bottom-center",
        start: getNumberFlag(args, "start", 1),
        size: getNumberFlag(args, "size", 10),
        margin: getNumberFlag(args, "margin", 28),
        prefix: getStringFlag(args, "prefix") ?? "",
        suffix: getStringFlag(args, "suffix") ?? "",
        color: getStringFlag(args, "color") ?? "#333333",
      });
      outputs.push(writeOrPreview(resolveOutputPath(first, "_numbered", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "watermark": {
      const res = await opWatermark(readInputBytes(first), {
        text: getStringFlag(args, "text") ?? "CONFIDENTIAL",
        opacity: getNumberFlag(args, "opacity", 0.25),
        rotation: getNumberFlag(args, "rotation", -35),
        size: getNumberFlag(args, "size", 42),
        color: getStringFlag(args, "color") ?? "#666666",
        scope: (getStringFlag(args, "scope") ?? "all") as "all",
        custom: getStringFlag(args, "pages", "ranges"),
      });
      outputs.push(writeOrPreview(resolveOutputPath(first, "_watermarked", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "crop": {
      const res = await opCrop(readInputBytes(first), {
        top: getNumberFlag(args, "top", 0),
        right: getNumberFlag(args, "right", 0),
        bottom: getNumberFlag(args, "bottom", 0),
        left: getNumberFlag(args, "left", 0),
        scope: (getStringFlag(args, "scope") ?? "all") as "all",
        custom: getStringFlag(args, "pages", "ranges"),
      });
      outputs.push(writeOrPreview(resolveOutputPath(first, "_cropped", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "jpg-to-pdf": {
      const pageSize = (getStringFlag(args, "page-size") ?? "a4") as "fit" | "a4" | "letter";
      const margin = getNumberFlag(args, "margin", 24);
      const res = await opJpgToPdf(
        inputs.map((p) => ({ path: p, bytes: readInputBytes(p) })),
        { pageSize, margin }
      );
      outputs.push(writeOrPreview(resolveOutputPath(first, "_images", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "compress": {
      const res = await opCompressLossless(readInputBytes(first));
      warnings.push(...res.warnings);
      outputs.push(
        writeOrPreview(resolveOutputPath(first, "_compressed", "pdf", pathOpts), res.bytes, writeOpts, {
          note: res.keptOriginal ? "kept original" : `${res.originalBytes} B → ${res.bytes.byteLength} B`,
        })
      );
      break;
    }
    case "repair": {
      const res = await opRepair(readInputBytes(first));
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_repaired", "pdf", pathOpts), res.bytes, writeOpts, { note: `engine: ${res.engine}` }));
      break;
    }
    case "protect": {
      const pw = readPasswordOption(args, "password", "password-env", true);
      if (!pw) throw new CliError("Provide --password-env <VAR>, --password-stdin, or --password <pw>.", EXIT_PASSWORD);
      const ownerPw = readPasswordOption(args, "owner-password", "owner-password-env", false);
      const bits = getNumberFlag(args, "bits", 256) === 128 ? 128 : 256;
      const res = await opProtect(readInputBytes(first), { userPassword: pw, ownerPassword: ownerPw, bits });
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_protected", "pdf", pathOpts), res.bytes, writeOpts, { note: `AES-${bits}` }));
      break;
    }
    case "unlock": {
      const pw = readPasswordOption(args, "password", "password-env", true) ?? "";
      const res = await opUnlock(readInputBytes(first), pw);
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_unlocked", "pdf", pathOpts), res.bytes, writeOpts));
      break;
    }
    case "pdf-to-pdfa": {
      const rawPart = getStringFlag(args, "part") ?? "2b";
      const part = (["1b", "2b", "3b"].includes(rawPart) ? rawPart : "2b") as "1b" | "2b" | "3b";
      const res = await opPdfToPdfa(readInputBytes(first), part, getStringFlag(args, "title"));
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_pdfa", "pdf", pathOpts), res.bytes, writeOpts, { note: `PDF/A-${part} prep` }));
      break;
    }
    case "forms": {
      const res = await opForms(readInputBytes(first), {
        fieldsJson: getStringFlag(args, "fields"),
        flatten: hasFlag(args, "flatten"),
      });
      if (res.bytes) {
        outputs.push(writeOrPreview(resolveOutputPath(first, "_filled", "pdf", pathOpts), res.bytes, writeOpts));
      } else {
        data = { fields: res.fieldNames };
      }
      break;
    }
    case "pdf-to-markdown": {
      const pages = await extractPdfPages(readInputBytes(first), readPasswordOption(args, "password", "password-env", false));
      const mdBytes = new TextEncoder().encode(pagesToMarkdown(pages));
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "md", pathOpts), mdBytes, writeOpts, { pages: pages.length }));
      break;
    }
    case "pdf-to-word": {
      const res = await opPdfToWord(readInputBytes(first));
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "docx", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "pdf-to-excel": {
      const format = getStringFlag(args, "format") === "csv" ? "csv" : "xlsx";
      const res = await opPdfToExcel(readInputBytes(first), format);
      outputs.push(writeOrPreview(resolveOutputPath(first, "", format, pathOpts), res.bytes, writeOpts, { pages: res.pages, note: `${res.rows} rows` }));
      break;
    }
    case "word-to-pdf": {
      const res = await opWordToPdf(readInputBytes(first));
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "powerpoint-to-pdf": {
      const res = await opPptToPdf(readInputBytes(first));
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "excel-to-pdf": {
      const isCsv = extname(first).toLowerCase() === ".csv";
      const res = await opExcelToPdf(readInputBytes(first), isCsv);
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "summarize": {
      const pages = await extractPdfPages(readInputBytes(first));
      const text = pages.map((p) => p.text).join("\n\n");
      const endpoint = getStringFlag(args, "endpoint");
      const apiKeyEnv = getStringFlag(args, "api-key-env");
      let md: string;
      if (endpoint && apiKeyEnv) {
        const key = process.env[apiKeyEnv] ?? "";
        if (!key) throw new CliError(`Env var "${apiKeyEnv}" is empty.`, EXIT_USAGE);
        md = await callOptInLlm({
          endpointUrl: endpoint,
          apiKey: key,
          model: getStringFlag(args, "model") ?? "gpt-4o-mini",
          systemPrompt: "Summarize the provided PDF text concisely in Markdown bullet points.",
          userText: text,
          offline,
        });
      } else {
        md = summarizeLocally(text, getNumberFlag(args, "max-sentences", 5)).md;
      }
      outputs.push(writeOrPreview(resolveOutputPath(first, "_summary", "md", pathOpts), new TextEncoder().encode(md), writeOpts, { pages: pages.length }));
      break;
    }
    case "translate": {
      const lang = (getStringFlag(args, "target", "lang") ?? "en").toLowerCase();
      const pages = await extractPdfPages(readInputBytes(first));
      const text = pages.map((p) => p.text).join("\n\n");
      const endpoint = getStringFlag(args, "endpoint");
      const apiKeyEnv = getStringFlag(args, "api-key-env");
      let body = text;
      if (endpoint && apiKeyEnv) {
        const key = process.env[apiKeyEnv] ?? "";
        if (!key) throw new CliError(`Env var "${apiKeyEnv}" is empty.`, EXIT_USAGE);
        body = await callOptInLlm({
          endpointUrl: endpoint,
          apiKey: key,
          model: getStringFlag(args, "model") ?? "gpt-4o-mini",
          systemPrompt: `Translate the provided text accurately to ${lang}. Preserve paragraph breaks.`,
          userText: text,
          offline,
        });
      } else {
        warnings.push("No --endpoint / --api-key-env supplied; exported extracted source text locally.");
      }
      outputs.push(
        writeOrPreview(resolveOutputPath(first, `_translated_${lang}`, "txt", pathOpts), new TextEncoder().encode(body), writeOpts, { pages: pages.length })
      );
      break;
    }
    case "pdf-to-jpg": {
      const fmt = getStringFlag(args, "format") === "png" ? "png" : "jpg";
      const pages = await opPdfToJpg(readInputBytes(first), {
        dpi: getNumberFlag(args, "dpi", 150),
        format: fmt,
        quality: getNumberFlag(args, "quality", 88),
        maxPages: getNumberFlag(args, "max-pages", 50),
      });
      for (const p of pages) {
        const target = resolveOutputPath(first, `_page_${p.pageNumber}`, p.ext, { outDir });
        outputs.push(writeOrPreview(target, p.bytes, writeOpts, { note: `${p.width}x${p.height}` }));
      }
      break;
    }
    case "pdf-to-powerpoint": {
      const res = await opPdfToPowerpoint(readInputBytes(first), {
        dpi: getNumberFlag(args, "dpi", 150),
        maxPages: getNumberFlag(args, "max-pages", 50),
      });
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "", "pptx", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "redact": {
      const res = await opPdfRedactRaster(readInputBytes(first), {
        boxes: getStringFlag(args, "boxes"),
        dpi: getNumberFlag(args, "dpi", 150),
        maxPages: getNumberFlag(args, "max-pages", 50),
      });
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_redacted", "pdf", pathOpts), res.bytes, writeOpts, { pages: res.pages }));
      break;
    }
    case "ocr": {
      const lang = getStringFlag(args, "lang", "language") ?? "eng";
      const res = await opOcrImageOrPdf(resolve(first), {
        language: lang,
        offline,
        dpi: getNumberFlag(args, "dpi", 150),
        maxPages: getNumberFlag(args, "max-pages", 25),
      });
      warnings.push(...res.warnings);
      outputs.push(writeOrPreview(resolveOutputPath(first, "_ocr", "txt", pathOpts), new TextEncoder().encode(res.text), writeOpts, { pages: res.pages, note: `lang: ${lang}` }));
      break;
    }
    case "workflow": {
      const rawSteps = (getStringFlag(args, "steps") ?? "compress").split(",").map((s) => s.trim()).filter(Boolean);
      let cur = inputs.length > 1 ? (await opMerge(inputs.map(readInputBytes))).bytes : readInputBytes(first);
      for (const step of rawSteps) {
        if (step === "rotate90") cur = (await opRotate(cur, { angle: 90, scope: "all" })).bytes;
        else if (step === "rotate180") cur = (await opRotate(cur, { angle: 180, scope: "all" })).bytes;
        else if (step === "rotate270") cur = (await opRotate(cur, { angle: 270, scope: "all" })).bytes;
        else if (step === "page-numbers") {
          cur = (await opPageNumbers(cur, { position: "bottom-center", start: 1, size: 10, margin: 28, prefix: "", suffix: "", color: "#333333" })).bytes;
        } else if (step === "watermark") {
          cur = (await opWatermark(cur, { text: getStringFlag(args, "text") ?? "CONFIDENTIAL", opacity: 0.25, rotation: -35, size: 42, color: "#666666", scope: "all" })).bytes;
        } else if (step === "compress") {
          const r = await opCompressLossless(cur);
          cur = r.bytes;
          warnings.push(...r.warnings);
        } else if (step === "protect") {
          const pw = readPasswordOption(args, "password", "password-env", true);
          if (!pw) throw new CliError("Workflow protect step requires --password-env, --password-stdin, or --password.", EXIT_PASSWORD);
          cur = (await opProtect(cur, { userPassword: pw, bits: 256 })).bytes;
        } else {
          throw new CliError(`Unknown workflow step "${step}". Supported: rotate90, rotate180, rotate270, page-numbers, watermark, compress, protect.`, EXIT_USAGE);
        }
      }
      outputs.push(writeOrPreview(resolveOutputPath(first, "_workflow", "pdf", pathOpts), cur, writeOpts, { note: rawSteps.join(" → ") }));
      break;
    }
    default:
      throw new CliError(`Unknown PDF tool "${tool}". Run \`clearcut list\`.`, EXIT_USAGE);
  }

  return {
    ok: true,
    command: `pdf ${tool}`,
    dryRun,
    inputs: inputs.map((p) => resolve(p)),
    outputs,
    warnings,
    durationMs: Math.round(performance.now() - started),
    data,
  };
}

async function handleImageTool(
  tool: string,
  inputs: string[],
  args: ParsedArgs,
  started: number
): Promise<CliJsonOutput> {
  const aiOrWeb = new Set(["upscale", "remove-background", "blur-face", "remove-watermark", "html-to-image"]);
  if (aiOrWeb.has(tool)) {
    throw new CliError(
      `Image tool "image ${tool}" requires the browser app / on-device AI model. Open ${WEB_BASE}/${tool}`,
      EXIT_MISSING_PACK
    );
  }
  const supported = new Set([
    "compress-svg",
    "compress",
    "resize",
    "crop",
    "rotate",
    "convert-to-jpg",
    "convert-from-jpg",
    "watermark",
    "meme",
    "editor",
  ]);
  if (!supported.has(tool)) {
    throw new CliError(`Unknown image tool "${tool}". Run \`clearcut list\`.`, EXIT_USAGE);
  }
  if (inputs.length === 0) {
    throw new CliError(`Usage: clearcut image ${tool} <input...> [options]`, EXIT_USAGE);
  }
  const dryRun = hasFlag(args, "dry-run");
  const overwrite = hasFlag(args, "overwrite");
  const inPlace = hasFlag(args, "in-place");
  const explicitOutput = getStringFlag(args, "output", "o");
  const outDir = getStringFlag(args, "out-dir");
  const warnings: string[] = [];
  const outputs: CliOutputItem[] = [];

  for (const input of inputs) {
    const raw = readInputBytes(input);
    const inExt = extname(input).replace(/^\./, "").toLowerCase() || "png";
    let res: ImageOpResult;
    let suffix = `_${tool}`;

    switch (tool) {
      case "compress-svg":
        res = opCompressSvg(raw);
        suffix = "_compressed";
        break;
      case "compress":
        res = await opCompressImage(raw, inExt, {
          quality: args.flags.has("quality") ? getNumberFlag(args, "quality", 80) : undefined,
        });
        suffix = "_compressed";
        break;
      case "resize":
        res = await opResizeImage(raw, inExt, {
          width: args.flags.has("width") ? getNumberFlag(args, "width", 0) : undefined,
          height: args.flags.has("height") ? getNumberFlag(args, "height", 0) : undefined,
          percent: args.flags.has("percent") ? getNumberFlag(args, "percent", 100) : undefined,
          fit: getStringFlag(args, "fit"),
        });
        suffix = "_resized";
        break;
      case "crop":
        res = await opCropImage(raw, inExt, {
          left: args.flags.has("left") ? getNumberFlag(args, "left", 0) : undefined,
          top: args.flags.has("top") ? getNumberFlag(args, "top", 0) : undefined,
          width: args.flags.has("width") ? getNumberFlag(args, "width", 0) : undefined,
          height: args.flags.has("height") ? getNumberFlag(args, "height", 0) : undefined,
          aspect: getStringFlag(args, "aspect"),
        });
        suffix = "_cropped";
        break;
      case "rotate":
        res = await opRotateImage(raw, inExt, {
          angle: getNumberFlag(args, "angle", 90),
          flipH: hasFlag(args, "flip-h"),
          flipV: hasFlag(args, "flip-v"),
        });
        suffix = "_rotated";
        break;
      case "convert-to-jpg":
        res = await opConvertToJpg(raw, {
          quality: getNumberFlag(args, "quality", 85),
          background: getStringFlag(args, "background"),
        });
        suffix = "_to_jpg";
        break;
      case "convert-from-jpg":
        res = await opConvertFromJpg(raw, {
          format: getStringFlag(args, "format") ?? "webp",
          quality: getNumberFlag(args, "quality", 85),
        });
        suffix = "_from_jpg";
        break;
      case "watermark": {
        const logoPath = getStringFlag(args, "image");
        res = await opWatermarkImage(raw, inExt, {
          text: getStringFlag(args, "text"),
          logoBytes: logoPath ? readInputBytes(logoPath) : undefined,
          opacity: args.flags.has("opacity") ? getNumberFlag(args, "opacity", 0.35) : undefined,
          position: getStringFlag(args, "position"),
          size: args.flags.has("size") ? getNumberFlag(args, "size", 0) : undefined,
          color: getStringFlag(args, "color"),
        });
        suffix = "_watermarked";
        break;
      }
      case "meme":
        res = await opMemeImage(raw, inExt, {
          top: getStringFlag(args, "top"),
          bottom: getStringFlag(args, "bottom"),
        });
        suffix = "_meme";
        break;
      case "editor":
        res = await opEditImage(raw, inExt, {
          brightness: args.flags.has("brightness") ? getNumberFlag(args, "brightness", 1) : undefined,
          contrast: args.flags.has("contrast") ? getNumberFlag(args, "contrast", 1) : undefined,
          saturation: args.flags.has("saturation") ? getNumberFlag(args, "saturation", 1) : undefined,
          grayscale: hasFlag(args, "grayscale"),
          blur: args.flags.has("blur") ? getNumberFlag(args, "blur", 0) : undefined,
          sharpen: args.flags.has("sharpen") ? getNumberFlag(args, "sharpen", 0) : undefined,
        });
        suffix = "_edited";
        break;
      default:
        throw new CliError(`Unknown image tool "${tool}".`, EXIT_USAGE);
    }

    warnings.push(...res.warnings);
    const target = resolveOutputPath(input, suffix, res.ext, {
      explicitOutput: inputs.length === 1 ? explicitOutput : undefined,
      outDir,
      inPlace,
    });
    const note =
      res.keptOriginal
        ? "kept original"
        : res.note ?? `${res.originalBytes} B → ${res.bytes.byteLength} B`;
    outputs.push(
      writeOrPreview(target, res.bytes, { overwrite, inPlace, dryRun }, { note })
    );
  }

  return {
    ok: true,
    command: `image ${tool}`,
    dryRun,
    inputs: inputs.map((p) => resolve(p)),
    outputs,
    warnings,
    durationMs: Math.round(performance.now() - started),
  };
}

async function main(): Promise<void> {
  const started = performance.now();
  const args = parseArgs(process.argv.slice(2));
  const json = hasFlag(args, "json");

  if (args.positionals.length === 0 || hasFlag(args, "help")) {
    printRootHelp();
    process.exitCode = EXIT_OK;
    return;
  }

  const group = args.positionals[0];
  try {
    let result: CliJsonOutput;
    if (group === "info") {
      result = await handleInfo(args, json, started);
    } else if (group === "list") {
      result = handleList(args, json, started);
    } else if (group === "pdf") {
      const tool = args.positionals[1];
      if (!tool) throw new CliError("Usage: clearcut pdf <tool> <inputs...>", EXIT_USAGE);
      result = await handlePdfTool(tool, args.positionals.slice(2), args, started);
    } else if (group === "image") {
      const tool = args.positionals[1];
      if (!tool) throw new CliError("Usage: clearcut image <tool> <inputs...>", EXIT_USAGE);
      result = await handleImageTool(tool, args.positionals.slice(2), args, started);
    } else {
      throw new CliError(`Unknown command "${group}". Run \`clearcut --help\`.`, EXIT_USAGE);
    }
    emit(result, json);
    process.exitCode = EXIT_OK;
  } catch (err) {
    const exitCode = err instanceof CliError ? err.exitCode : EXIT_RUNTIME;
    const message = err instanceof Error ? err.message : String(err);
    emit(
      {
        ok: false,
        command: args.positionals.join(" "),
        inputs: args.positionals.slice(2).map((p) => resolve(p)),
        outputs: [],
        warnings: [],
        durationMs: Math.round(performance.now() - started),
        error: message,
      },
      json
    );
    process.exitCode = exitCode;
  } finally {
    await terminateNodeQpdf();
  }
}

void main();
