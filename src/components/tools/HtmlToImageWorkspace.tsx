"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileUp,
  Info,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  HTML_STARTER_SNIPPETS,
  buildForeignObjectSvg,
  buildPreviewSrcDoc,
  computeSafeExportSize,
  detectExternalResources,
  sanitizeHtmlSnippet,
} from "@/lib/image-ops/html-sanitize";
import {
  blobToFile,
  encodeCanvasToBlob,
  parseSvgDimensions,
  resolveBlobFormat,
  timedAsync,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type { HtmlExportFormat, ToolId } from "@/types/studio";

const HTML_TOOL = getToolById("html-to-image");

const VIEWPORT_PRESETS = [
  { id: "social", label: "Social Card", width: 1200, height: 630 },
  { id: "desktop", label: "Desktop", width: 1280, height: 720 },
  { id: "tablet", label: "Tablet", width: 768, height: 1024 },
  { id: "mobile", label: "Mobile", width: 390, height: 844 },
  { id: "custom", label: "Custom", width: 1200, height: 630 },
];

export function HtmlToImageWorkspace() {
  const { addHistoryItem, sendToTool } = useSession();

  const [htmlInput, setHtmlInput] = useState(HTML_STARTER_SNIPPETS[0].html);
  const [sourceName, setSourceName] = useState("snippet.html");
  const [viewportPreset, setViewportPreset] = useState("social");
  const [width, setWidth] = useState(1200);
  const [height, setHeight] = useState(630);
  const [scale, setScale] = useState<1 | 2>(1);
  const [transparentBg, setTransparentBg] = useState(false);
  const [bgColor, setBgColor] = useState("#09090b");
  const [exportFormat, setExportFormat] =
    useState<HtmlExportFormat>("image/png");
  const [quality, setQuality] = useState(0.92);

  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewBoxWidth, setPreviewBoxWidth] = useState(640);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const update = () => setPreviewBoxWidth(Math.max(240, el.clientWidth - 24));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  const isRawSvg = useMemo(
    () => /^\s*(?:<\?xml[^>]*>\s*)?<svg\b/i.test(htmlInput),
    [htmlInput]
  );

  const externalUrls = useMemo(
    () => detectExternalResources(htmlInput),
    [htmlInput]
  );

  const exportSize = useMemo(
    () => computeSafeExportSize(width, height, scale),
    [width, height, scale]
  );

  const previewSrcDoc = useMemo(
    () =>
      buildPreviewSrcDoc(
        htmlInput,
        exportSize.width,
        exportSize.height,
        transparentBg ? null : bgColor
      ),
    [bgColor, exportSize.height, exportSize.width, htmlInput, transparentBg]
  );

  const previewScale = useMemo(
    () => Math.min(1, previewBoxWidth / exportSize.width, 460 / exportSize.height),
    [exportSize.height, exportSize.width, previewBoxWidth]
  );

  const handleFileUpload = async (file: File) => {
    if (!/\.(html?|svg)$/i.test(file.name) && !file.type.includes("html") && !file.type.includes("svg")) {
      setErrorMsg("Please upload an .html, .htm, or .svg file.");
      return;
    }
    setErrorMsg(null);
    const text = await file.text();
    setSourceName(file.name);
    setHtmlInput(text);
    if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") {
      const dims = parseSvgDimensions(text);
      setViewportPreset("custom");
      setWidth(dims.width);
      setHeight(dims.height);
    }
  };

  const renderOutputBlob = async (): Promise<{
    blob: Blob;
    format: HtmlExportFormat;
    durationMs: number;
  }> => {
    const { result, durationMs } = await timedAsync(async () => {
      const bg = transparentBg ? null : bgColor;

      const svgMarkup = isRawSvg
        ? sanitizeHtmlSnippet(htmlInput)
        : buildForeignObjectSvg(
            htmlInput,
            exportSize.width,
            exportSize.height,
            bg
          );

      if (exportFormat === "image/svg+xml") {
        return {
          blob: new Blob([svgMarkup], { type: "image/svg+xml" }),
          format: "image/svg+xml" as HtmlExportFormat,
        };
      }

      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
      const img = new Image();
      img.crossOrigin = "anonymous";

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () =>
          reject(
            new Error(
              "Browser could not rasterize this HTML/SVG. Check for malformed tags or unsupported CSS/external assets (Safari has stricter SVG foreignObject limits)."
            )
          );
        img.src = svgDataUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = exportSize.exportW;
      canvas.height = exportSize.exportH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      if (exportFormat === "image/jpeg" || !transparentBg) {
        ctx.fillStyle = bgColor || "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      try {
        const blob = await encodeCanvasToBlob(canvas, exportFormat, quality);
        return {
          blob,
          format: resolveBlobFormat(blob, exportFormat) as HtmlExportFormat,
        };
      } catch {
        throw new Error(
          "Canvas export was tainted by a cross-origin resource. Remove external http(s) URLs or inline assets as data URIs."
        );
      }
    });
    return { ...result, durationMs };
  };

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const { blob, format, durationMs } = await renderOutputBlob();
      const filename = buildOutputFilename(
        sourceName,
        format,
        undefined,
        HTML_TOOL.filenameSuffix
      );
      triggerBlobDownload(blob, filename);
      addHistoryItem({
        toolId: HTML_TOOL.id,
        toolLabel: HTML_TOOL.shortName,
        name: sourceName,
        sizeBytes: new Blob([htmlInput]).size,
        width: exportSize.exportW,
        height: exportSize.exportH,
        originalBlob: blob,
        outputBlob: blob,
        outputFormat: format,
        filenameSuffix: HTML_TOOL.filenameSuffix,
        durationMs,
        metaLabel: `${exportSize.exportW}×${exportSize.exportH}`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSend = async (targetToolId: ToolId) => {
    if (isExporting) return;
    setIsExporting(true);
    setSendOpen(false);
    setErrorMsg(null);
    try {
      const { blob, format } = await renderOutputBlob();
      const filename = buildOutputFilename(
        sourceName,
        format,
        undefined,
        HTML_TOOL.filenameSuffix
      );
      sendToTool(targetToolId, [blobToFile(blob, filename)]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const sendTargets = useMemo(() => getSendToTargets("html-to-image"), []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm,.svg,text/html,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileUpload(f);
          e.target.value = "";
        }}
      />

      <SiteHeader
        subtitle={HTML_TOOL.name}
        desktopActions={
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload .html / .svg
            </button>
            <button
              type="button"
              onClick={() => setSendOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-300"
            >
              <Send className="h-3.5 w-3.5 text-emerald-400" />
              Send To
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export Image
            </button>
          </div>
        }
      />
      <h1 className="sr-only">{HTML_TOOL.name}</h1>

      <main className="cc-container py-6 sm:py-8">
        {/* Controls Toolbar */}
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Starter</span>
              {HTML_STARTER_SNIPPETS.map((snippet) => (
                <button
                  key={snippet.id}
                  type="button"
                  onClick={() => {
                    setHtmlInput(snippet.html);
                    setSourceName(`${snippet.id}.html`);
                    setWidth(snippet.width);
                    setHeight(snippet.height);
                    setViewportPreset(
                      snippet.id === "social-card" ? "social" : "custom"
                    );
                    setErrorMsg(null);
                  }}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  {snippet.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={viewportPreset}
                onChange={(e) => {
                  const id = e.target.value;
                  setViewportPreset(id);
                  const found = VIEWPORT_PRESETS.find((p) => p.id === id);
                  if (found && id !== "custom") {
                    setWidth(found.width);
                    setHeight(found.height);
                  }
                }}
                aria-label="Viewport preset"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
              >
                {VIEWPORT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {p.id !== "custom" ? ` (${p.width}×${p.height})` : ""}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-1 text-[11px] text-zinc-400">
                W
                <input
                  type="number"
                  min={64}
                  max={4096}
                  value={width}
                  onChange={(e) => {
                    setViewportPreset("custom");
                    setWidth(Number(e.target.value) || 64);
                  }}
                  className="w-16 rounded-lg border border-zinc-800 bg-zinc-950 px-1.5 py-1 font-mono text-xs text-zinc-100"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px] text-zinc-400">
                H
                <input
                  type="number"
                  min={64}
                  max={4096}
                  value={height}
                  onChange={(e) => {
                    setViewportPreset("custom");
                    setHeight(Number(e.target.value) || 64);
                  }}
                  className="w-16 rounded-lg border border-zinc-800 bg-zinc-950 px-1.5 py-1 font-mono text-xs text-zinc-100"
                />
              </label>

              <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                {([1, 2] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`rounded-lg px-2 py-1 font-semibold ${
                      scale === s
                        ? "bg-zinc-800 text-emerald-300"
                        : "text-zinc-400"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                  className="accent-emerald-500"
                />
                Transparent
              </label>

              {!transparentBg && (
                <input
                  type="color"
                  value={bgColor}
                  aria-label="Background color"
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              )}

              <select
                value={exportFormat}
                onChange={(e) =>
                  setExportFormat(e.target.value as HtmlExportFormat)
                }
                aria-label="Export format"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
              >
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
                <option value="image/svg+xml">SVG</option>
              </select>

              {exportFormat !== "image/png" &&
                exportFormat !== "image/svg+xml" && (
                  <input
                    type="range"
                    min={40}
                    max={98}
                    value={Math.round(quality * 100)}
                    onChange={(e) => setQuality(Number(e.target.value) / 100)}
                    aria-label="Quality"
                    className="w-20 accent-emerald-500"
                  />
                )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span>
              Output: <strong className="font-mono text-zinc-300">{exportSize.exportW}×{exportSize.exportH} px</strong>
              {exportSize.capped ? " (capped to browser safety limit)" : ""}
              {isRawSvg ? " • Raw SVG mode" : " • Sanitized SVG foreignObject mode"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Info className="h-3.5 w-3.5 text-zinc-600" />
              Scripts, event handlers &amp; javascript: URLs are stripped before preview &amp; export.
            </span>
          </div>
        </div>

        {/* Mobile Actions */}
        <div className="mb-4 grid grid-cols-3 gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-medium"
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload
          </button>
          <button
            type="button"
            onClick={() => setSendOpen(true)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-medium"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownload()}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>

        {/* Honest External Resource & CORS Warnings */}
        {externalUrls.length > 0 && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Detected {externalUrls.length} external resource URL(s)
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200/85">
                Cross-origin images, fonts, or stylesheets may be blocked or
                taint canvas exports under browser security and{" "}
                <code>COEP: credentialless</code>. Prefer inline styles and{" "}
                <code>data:</code> URIs.
              </p>
            </div>
          </div>
        )}

        <div className="mb-4 flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-2.5 text-[11px] text-zinc-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <span>
            <strong className="text-zinc-200">Local snippet mode only:</strong>{" "}
            Capturing arbitrary external URLs directly in the browser is blocked
            by CORS and same-origin rules. ClearCut stays zero-server; an unused{" "}
            <code className="font-mono text-zinc-300">UrlCaptureAdapter</code>{" "}
            interface is reserved for optional future Playwright/Chromium worker
            integration.
          </span>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Code Editor */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="html-snippet-input"
                className="text-xs font-semibold tracking-wider text-zinc-400 uppercase"
              >
                HTML / Inline CSS / SVG
              </label>
              <span className="font-mono text-[11px] text-zinc-500">
                {sourceName}
              </span>
            </div>
            <textarea
              id="html-snippet-input"
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
              spellCheck={false}
              className="h-[440px] w-full resize-y rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Sandboxed Live Preview */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Sandboxed Preview
              </span>
              <span className="font-mono text-[11px] text-zinc-500">
                sandbox=&quot;&quot; (scripts disabled)
              </span>
            </div>
            <div
              ref={previewContainerRef}
              className="checkerboard flex min-h-[440px] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-3"
            >
              <div
                style={{
                  width: `${Math.round(exportSize.width * previewScale)}px`,
                  height: `${Math.round(exportSize.height * previewScale)}px`,
                }}
                className="relative overflow-hidden rounded-lg border border-zinc-700/60 shadow-2xl"
              >
                <iframe
                  title="Sandboxed HTML preview"
                  sandbox=""
                  srcDoc={previewSrcDoc}
                  width={exportSize.width}
                  height={exportSize.height}
                  style={{
                    width: `${exportSize.width}px`,
                    height: `${exportSize.height}px`,
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                    border: 0,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {sendOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Send rendered image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send rendered image to
              </p>
              <button
                type="button"
                onClick={() => setSendOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
              {sendTargets.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => void handleSend(target.id)}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-900 hover:text-emerald-300"
                >
                  <span>{target.name}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
