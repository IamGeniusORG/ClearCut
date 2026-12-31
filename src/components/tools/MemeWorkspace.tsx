"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowRight,
  Download,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  MEME_TEMPLATES,
  templateSvgToDataUrl,
} from "@/lib/image-ops/meme-templates";
import {
  blobToFile,
  encodeCanvasToBlob,
  isSupportedRasterFile,
  resolveBlobFormat,
  timedAsync,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type { OutputFormat, ToolId } from "@/types/studio";

const MEME_TOOL = getToolById("meme");

type MemeFont = "impact" | "arial" | "georgia" | "inter" | "mono";

interface MemeTextLayer {
  id: string;
  text: string;
  xPct: number; // 0..100
  yPct: number; // 0..100
  fontFamily: MemeFont;
  fontSizePct: number; // relative to min(natW, natH)
  fillColor: string;
  strokeColor: string;
  strokeWidthPct: number; // relative to fontSize
  uppercase: boolean;
  align: CanvasTextAlign;
  opacity: number; // 0.1..1
}

function resolveMemeFont(font: MemeFont): string {
  switch (font) {
    case "impact":
      return 'Impact, "Arial Black", "Segoe UI", sans-serif';
    case "arial":
      return 'Arial, Helvetica, sans-serif';
    case "georgia":
      return 'Georgia, "Times New Roman", serif';
    case "mono":
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    case "inter":
    default:
      return 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  }
}

function createLayer(overrides: Partial<MemeTextLayer> = {}): MemeTextLayer {
  return {
    id: crypto.randomUUID(),
    text: "NEW TEXT",
    xPct: 50,
    yPct: 50,
    fontFamily: "impact",
    fontSizePct: 8,
    fillColor: "#ffffff",
    strokeColor: "#000000",
    strokeWidthPct: 14,
    uppercase: true,
    align: "center",
    opacity: 1,
    ...overrides,
  };
}

export function MemeWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    MEME_TEMPLATES[0].id
  );
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>(MEME_TEMPLATES[0].id);
  const [baseSize, setBaseSize] = useState<{ w: number; h: number }>({
    w: MEME_TEMPLATES[0].width,
    h: MEME_TEMPLATES[0].height,
  });

  const [layers, setLayers] = useState<MemeTextLayer[]>([
    createLayer({ text: "TOP TEXT", yPct: 11 }),
    createLayer({ text: "BOTTOM TEXT", yPct: 89 }),
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);

  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState(0.92);
  const [isExporting, setIsExporting] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const customUrlRef = useRef<string | null>(null);
  const dragLayerRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
  } | null>(null);

  const activeLayer = useMemo(
    () => layers.find((l) => l.id === activeLayerId) ?? layers[0] ?? null,
    [layers, activeLayerId]
  );

  const activeSrc = useMemo(() => {
    if (customUrl) return customUrl;
    const tpl =
      MEME_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
      MEME_TEMPLATES[0];
    return templateSvgToDataUrl(tpl.svg);
  }, [customUrl, selectedTemplateId]);

  useEffect(() => {
    customUrlRef.current = customUrl;
  }, [customUrl]);

  useEffect(() => {
    return () => {
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    };
  }, []);

  const drawMeme = useCallback(
    (
      canvas: HTMLCanvasElement,
      img: HTMLImageElement,
      targetW: number,
      targetH: number,
      drawSelection: boolean
    ) => {
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const refEdge = Math.min(targetW, targetH);

      for (const layer of layers) {
        const display = layer.uppercase ? layer.text.toUpperCase() : layer.text;
        const lines = display.split("\n");
        const fontSize = Math.max(
          14,
          Math.round((layer.fontSizePct / 100) * refEdge)
        );
        const lineHeight = fontSize * 1.15;
        const x = (layer.xPct / 100) * targetW;
        const y = (layer.yPct / 100) * targetH;
        const strokeWidth = Math.max(
          0,
          (layer.strokeWidthPct / 100) * fontSize
        );

        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.font = `900 ${fontSize}px ${resolveMemeFont(layer.fontFamily)}`;
        ctx.textAlign = layer.align;
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;

        const totalH = lines.length * lineHeight;
        let maxLineW = 0;

        for (let i = 0; i < lines.length; i += 1) {
          const lineY = y - totalH / 2 + lineHeight / 2 + i * lineHeight;
          const lineW = ctx.measureText(lines[i]).width;
          if (lineW > maxLineW) maxLineW = lineW;
          if (strokeWidth > 0) {
            ctx.strokeStyle = layer.strokeColor;
            ctx.lineWidth = strokeWidth;
            ctx.strokeText(lines[i], x, lineY);
          }
          ctx.fillStyle = layer.fillColor;
          ctx.fillText(lines[i], x, lineY);
        }

        if (drawSelection && activeLayer?.id === layer.id) {
          let boxX = x - maxLineW / 2;
          if (layer.align === "left") boxX = x;
          else if (layer.align === "right") boxX = x - maxLineW;
          ctx.strokeStyle = "rgba(52, 211, 153, 0.9)";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(boxX - 10, y - totalH / 2 - 6, maxLineW + 20, totalH + 12);
        }

        ctx.restore();
      }
    },
    [activeLayer?.id, layers]
  );

  // Load image source (data URI SVG template or local blob URL)
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 800;
      setBaseSize({ w, h });
      const canvas = previewCanvasRef.current;
      if (canvas) {
        drawMeme(canvas, img, w, h, true);
      }
    };
    img.onerror = () => {
      if (!cancelled) setErrorMsg("Failed to load image source.");
    };
    img.src = activeSrc;
    return () => {
      cancelled = true;
    };
  }, [activeSrc, drawMeme]);

  // Redraw on layer change
  useEffect(() => {
    const img = loadedImageRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas) return;
    drawMeme(canvas, img, baseSize.w, baseSize.h, true);
  }, [baseSize.h, baseSize.w, drawMeme, layers]);

  const loadCustomFile = useCallback((file: File) => {
    if (!isSupportedRasterFile(file)) {
      setErrorMsg("Please select a JPG, PNG, or WebP image.");
      return;
    }
    setErrorMsg(null);
    if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    const url = URL.createObjectURL(file);
    customUrlRef.current = url;
    setCustomFile(file);
    setCustomUrl(url);
    setSourceName(file.name || "meme.png");
  }, []);

  // Consume "Send To..." handoff
  const handoffDoneRef = useRef(false);
  useEffect(() => {
    if (handoffDoneRef.current) return;
    handoffDoneRef.current = true;
    const files = consumeHandoff("meme");
    if (files.length > 0) {
      const t = setTimeout(() => loadCustomFile(files[0]), 0);
      return () => clearTimeout(t);
    }
  }, [consumeHandoff, loadCustomFile]);

  // Global clipboard paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) loadCustomFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadCustomFile]);

  // Close Send modal on Escape
  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  const updateLayer = (id: string, patch: Partial<MemeTextLayer>) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas || layers.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;

    // Pick closest text layer
    let nearest = layers[0];
    let bestDist = Infinity;
    for (const l of layers) {
      const dist = Math.hypot(l.xPct - px, l.yPct - py);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = l;
      }
    }

    setActiveLayerId(nearest.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragLayerRef.current = {
      id: nearest.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPct: nearest.xPct,
      startYPct: nearest.yPct,
    };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragLayerRef.current;
    const canvas = previewCanvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    updateLayer(drag.id, {
      xPct: Math.max(4, Math.min(96, drag.startXPct + dxPct)),
      yPct: Math.max(4, Math.min(96, drag.startYPct + dyPct)),
    });
  };

  const handleCanvasPointerUp = () => {
    dragLayerRef.current = null;
  };

  const exportMemeBlob = async (): Promise<{
    blob: Blob;
    format: OutputFormat;
    durationMs: number;
  }> => {
    const img = loadedImageRef.current;
    if (!img) throw new Error("Image not loaded yet.");
    const { result, durationMs } = await timedAsync(async () => {
      const outCanvas = document.createElement("canvas");
      drawMeme(outCanvas, img, baseSize.w, baseSize.h, false);
      if (outputFormat === "image/jpeg") {
        const bgCanvas = document.createElement("canvas");
        bgCanvas.width = outCanvas.width;
        bgCanvas.height = outCanvas.height;
        const bctx = bgCanvas.getContext("2d");
        if (bctx) {
          bctx.fillStyle = "#09090b";
          bctx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
          bctx.drawImage(outCanvas, 0, 0);
          const blob = await encodeCanvasToBlob(bgCanvas, outputFormat, quality);
          return {
            blob,
            format: resolveBlobFormat(blob, outputFormat),
          };
        }
      }
      const blob = await encodeCanvasToBlob(outCanvas, outputFormat, quality);
      return {
        blob,
        format: resolveBlobFormat(blob, outputFormat),
      };
    });
    return { ...result, durationMs };
  };

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { blob, format, durationMs } = await exportMemeBlob();
      const filename = buildOutputFilename(
        sourceName,
        format,
        undefined,
        MEME_TOOL.filenameSuffix
      );
      triggerBlobDownload(blob, filename);
      addHistoryItem({
        toolId: MEME_TOOL.id,
        toolLabel: MEME_TOOL.shortName,
        name: sourceName,
        sizeBytes: customFile?.size ?? blob.size,
        width: baseSize.w,
        height: baseSize.h,
        originalBlob: customFile ?? blob,
        outputBlob: blob,
        outputFormat: format,
        filenameSuffix: MEME_TOOL.filenameSuffix,
        durationMs,
        metaLabel: `${layers.length} text layer(s)`,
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
    try {
      const { blob, format } = await exportMemeBlob();
      const filename = buildOutputFilename(
        sourceName,
        format,
        undefined,
        MEME_TOOL.filenameSuffix
      );
      sendToTool(targetToolId, [blobToFile(blob, filename)]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const sendTargets = useMemo(() => getSendToTargets("meme"), []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadCustomFile(f);
          e.target.value = "";
        }}
      />

      <SiteHeader
        subtitle={MEME_TOOL.name}
        desktopActions={
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Upload Image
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
              Download Meme
            </button>
          </div>
        }
      />
      <h1 className="sr-only">{MEME_TOOL.name}</h1>

      <main className="cc-container py-6 sm:py-8">
        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Mobile Actions */}
        <div className="mb-4 grid grid-cols-3 gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-medium"
          >
            <ImagePlus className="h-3.5 w-3.5" />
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
            Save
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Canvas & Templates */}
          <div className="flex flex-col gap-4 lg:col-span-2">
            <div className="checkerboard flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-3 sm:p-5">
              <canvas
                ref={previewCanvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="max-h-[65vh] w-auto max-w-full cursor-move rounded-lg touch-none shadow-2xl"
              />
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Starter Templates (Local Vector — Zero Hotlinks)
                </span>
                <span className="font-mono text-[11px] text-zinc-500">
                  {baseSize.w}×{baseSize.h} px
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {MEME_TEMPLATES.map((tpl) => {
                  const selected = !customUrl && selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        if (customUrlRef.current) {
                          URL.revokeObjectURL(customUrlRef.current);
                          customUrlRef.current = null;
                        }
                        setCustomFile(null);
                        setCustomUrl(null);
                        setSelectedTemplateId(tpl.id);
                        setSourceName(tpl.id);
                      }}
                      className={`flex shrink-0 flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
                        selected
                          ? "border-emerald-400 bg-emerald-500/10"
                          : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                      }`}
                    >
                      <img
                        src={templateSvgToDataUrl(tpl.svg)}
                        alt={tpl.name}
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                      <span className="max-w-[72px] truncate text-[10px] font-medium text-zinc-300">
                        {tpl.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Text Layers ({layers.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    const next = createLayer({
                      text: "CAPTION",
                      yPct: 50,
                    });
                    setLayers((prev) => [...prev, next]);
                    setActiveLayerId(next.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Text
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {layers.map((layer, idx) => (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      activeLayer?.id === layer.id
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    #{idx + 1}: {layer.text.slice(0, 12) || "Empty"}
                  </button>
                ))}
              </div>

              {activeLayer && (
                <div className="flex flex-col gap-3 border-t border-zinc-800/70 pt-3">
                  <textarea
                    rows={2}
                    value={activeLayer.text}
                    onChange={(e) =>
                      updateLayer(activeLayer.id, { text: e.target.value })
                    }
                    placeholder="Type meme text..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Font
                      <select
                        value={activeLayer.fontFamily}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, {
                            fontFamily: e.target.value as MemeFont,
                          })
                        }
                        className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200"
                      >
                        <option value="impact">Impact</option>
                        <option value="arial">Arial</option>
                        <option value="georgia">Georgia</option>
                        <option value="inter">Inter</option>
                        <option value="mono">JetBrains Mono</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Align
                      <select
                        value={activeLayer.align}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, {
                            align: e.target.value as CanvasTextAlign,
                          })
                        }
                        className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200"
                      >
                        <option value="center">Center</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    Size ({activeLayer.fontSizePct}%)
                    <input
                      type="range"
                      min={3}
                      max={20}
                      step={0.5}
                      value={activeLayer.fontSizePct}
                      onChange={(e) =>
                        updateLayer(activeLayer.id, {
                          fontSizePct: Number(e.target.value),
                        })
                      }
                      className="w-36 accent-emerald-500"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    Outline ({activeLayer.strokeWidthPct}%)
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={activeLayer.strokeWidthPct}
                      onChange={(e) =>
                        updateLayer(activeLayer.id, {
                          strokeWidthPct: Number(e.target.value),
                        })
                      }
                      className="w-36 accent-emerald-500"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    Opacity ({Math.round(activeLayer.opacity * 100)}%)
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(activeLayer.opacity * 100)}
                      onChange={(e) =>
                        updateLayer(activeLayer.id, {
                          opacity: Number(e.target.value) / 100,
                        })
                      }
                      className="w-36 accent-emerald-500"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      Fill
                      <input
                        type="color"
                        value={activeLayer.fillColor}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, {
                            fillColor: e.target.value,
                          })
                        }
                        className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      Stroke
                      <input
                        type="color"
                        value={activeLayer.strokeColor}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, {
                            strokeColor: e.target.value,
                          })
                        }
                        className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                      <input
                        type="checkbox"
                        checked={activeLayer.uppercase}
                        onChange={(e) =>
                          updateLayer(activeLayer.id, {
                            uppercase: e.target.checked,
                          })
                        }
                        className="accent-emerald-500"
                      />
                      ALL CAPS
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(activeLayer.id, { xPct: 50, yPct: 11 })
                      }
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
                    >
                      Snap Top
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(activeLayer.id, { xPct: 50, yPct: 89 })
                      }
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
                    >
                      Snap Bottom
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLayers((prev) =>
                          prev.filter((l) => l.id !== activeLayer.id)
                        );
                        setActiveLayerId(null);
                      }}
                      aria-label="Delete text layer"
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Export Format
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={outputFormat}
                  onChange={(e) =>
                    setOutputFormat(e.target.value as OutputFormat)
                  }
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
                >
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
                {outputFormat !== "image/png" && (
                  <label className="flex items-center gap-2 text-[11px] text-zinc-400">
                    {Math.round(quality * 100)}%
                    <input
                      type="range"
                      min={40}
                      max={98}
                      value={Math.round(quality * 100)}
                      onChange={(e) => setQuality(Number(e.target.value) / 100)}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">
                Drag any text directly on the canvas. Exports render at full{" "}
                {baseSize.w}×{baseSize.h} resolution without selection boxes.
              </p>
              {baseSize.w * baseSize.h > 16_777_216 && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  Image exceeds iOS Safari&apos;s safe 16 MP canvas limit—resize
                  it first if mobile export produces a blank file.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      {sendOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Send meme to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send meme to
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
