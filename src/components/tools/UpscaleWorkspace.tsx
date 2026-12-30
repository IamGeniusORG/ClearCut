"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ImagePlus,
  Loader2,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  UploadCloud,
  WandSparkles,
  X,
} from "lucide-react";
import { CompareSlider } from "@/components/CompareSlider";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  MAX_UPSCALE_SIDE,
  computeUpscaleOutputSize,
} from "@/lib/image-ops/upscale";
import {
  cancelActiveUpscale,
  runUpscaleImage,
} from "@/lib/image-ops/upscale-client";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  getImageDimensions,
  isSupportedRasterFile,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type {
  OutputFormat,
  ToolId,
  UpscaleEngine,
  UpscaleScale,
} from "@/types/studio";

const UPSCALE_TOOL = getToolById("upscale");

export function UpscaleWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [scale, setScale] = useState<UpscaleScale>(2);
  const [engine, setEngine] = useState<UpscaleEngine>("ai");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState(0.92);

  const [isDragging, setIsDragging] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    w: number;
    h: number;
    format: OutputFormat;
    label: string;
    durationMs: number;
  } | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    resultUrlRef.current = resultUrl;
  }, [resultUrl]);

  useEffect(() => {
    return () => {
      cancelActiveUpscale();
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const clearResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResultUrl(null);
    setResultBlob(null);
    setResultMeta(null);
    setFallbackNote(null);
  }, []);

  const loadFile = useCallback(
    async (file: File) => {
      if (!isSupportedRasterFile(file)) {
        setErrorMsg("Please select a JPG, PNG, or WebP image.");
        return;
      }
      setErrorMsg(null);
      clearResult();
      let dims: { width: number; height: number };
      try {
        dims = await getImageDimensions(file);
      } catch {
        setErrorMsg("Could not read image dimensions.");
        return;
      }
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      setSourceFile(file);
      setSourceUrl(url);
      setNatSize({ w: dims.width, h: dims.height });
    },
    [clearResult]
  );

  // Consume "Send To..." handoff
  const handoffDoneRef = useRef(false);
  useEffect(() => {
    if (handoffDoneRef.current) return;
    handoffDoneRef.current = true;
    const files = consumeHandoff("upscale");
    if (files.length > 0) {
      const t = setTimeout(() => void loadFile(files[0]), 0);
      return () => clearTimeout(t);
    }
  }, [consumeHandoff, loadFile]);

  // Global clipboard paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) void loadFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadFile]);

  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  const projected = useMemo(() => {
    if (natSize.w <= 0) return null;
    return computeUpscaleOutputSize(natSize.w, natSize.h, scale);
  }, [natSize.h, natSize.w, scale]);

  const handleRun = async () => {
    if (!sourceFile || isRunning) return;
    setIsRunning(true);
    setErrorMsg(null);
    setProgressPct(0);
    setProgressStage("Starting");
    clearResult();

    try {
      const res = await runUpscaleImage(
        sourceFile,
        scale,
        engine,
        outputFormat,
        quality,
        (pct, stage) => {
          setProgressPct(pct);
          setProgressStage(stage);
        }
      );

      const url = URL.createObjectURL(res.blob);
      const engineLabel =
        res.usedEngine === "ai-webgpu"
          ? "AI WebGPU"
          : res.usedEngine === "ai-wasm"
            ? "AI WASM"
            : "Bicubic";

      setResultBlob(res.blob);
      setResultUrl(url);
      setResultMeta({
        w: res.width,
        h: res.height,
        format: res.format,
        label: `${scale}× (${engineLabel})${res.capped ? " · capped" : ""}`,
        durationMs: res.durationMs,
      });
      if (res.fallbackReason) setFallbackNote(res.fallbackReason);

      addHistoryItem({
        toolId: UPSCALE_TOOL.id,
        toolLabel: UPSCALE_TOOL.shortName,
        name: sourceFile.name,
        sizeBytes: sourceFile.size,
        width: res.width,
        height: res.height,
        originalBlob: sourceFile,
        outputBlob: res.blob,
        outputFormat: res.format,
        filenameSuffix: UPSCALE_TOOL.filenameSuffix,
        durationMs: res.durationMs,
        metaLabel: `${res.width}×${res.height} (${engineLabel})`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upscale failed.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleDownload = () => {
    if (!resultBlob || !sourceFile || !resultMeta) return;
    const filename = buildOutputFilename(
      sourceFile.name,
      resultMeta.format,
      undefined,
      UPSCALE_TOOL.filenameSuffix
    );
    triggerBlobDownload(resultBlob, filename);
  };

  const handleSend = (targetToolId: ToolId) => {
    if (!resultBlob || !sourceFile || !resultMeta) return;
    const filename = buildOutputFilename(
      sourceFile.name,
      resultMeta.format,
      undefined,
      UPSCALE_TOOL.filenameSuffix
    );
    setSendOpen(false);
    sendToTool(targetToolId, [blobToFile(resultBlob, filename)]);
  };

  const sendTargets = useMemo(() => getSendToTargets("upscale"), []);

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void loadFile(f);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadFile(f);
          e.target.value = "";
        }}
      />

      <SiteHeader
        subtitle={UPSCALE_TOOL.name}
        showPrivacyBadge={!sourceFile}
        desktopActions={
          sourceFile ? (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Change Image
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelActiveUpscale();
                  setIsRunning(false);
                  clearResult();
                  if (sourceUrlRef.current) {
                    URL.revokeObjectURL(sourceUrlRef.current);
                    sourceUrlRef.current = null;
                  }
                  setSourceFile(null);
                  setSourceUrl(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          ) : undefined
        }
      />

      <main className="cc-container py-6 sm:py-8">
        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}
        {fallbackNote && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{fallbackNote}</span>
          </div>
        )}

        {!sourceUrl ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Upscale images on your device.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Enlarge photos 2× or 4× using tiled Real-ESRGAN AI (4.65 MB model
              cached once in your browser) with automatic bicubic fallback.
            </p>
            <div
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`mt-8 flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 transition ${
                isDragging
                  ? "border-emerald-400 bg-emerald-500/10"
                  : "border-zinc-800 bg-zinc-900/35 hover:border-zinc-600 hover:bg-zinc-900/60"
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <UploadCloud className="h-7 w-7" />
              </div>
              <span className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">
                <ImagePlus className="h-4 w-4" />
                Choose Image
              </span>
              <p className="mt-4 text-xs text-zinc-400">
                JPG, PNG, or WebP — drop, browse, or{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>
              </p>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Preview */}
            <div className="flex flex-col gap-3 lg:col-span-2">
              <div className="checkerboard flex min-h-[320px] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-4">
                <img
                  src={resultUrl ?? sourceUrl}
                  alt={resultUrl ? "Upscaled output" : "Original image"}
                  className="max-h-[65vh] w-auto max-w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                <span>
                  Input: <strong className="font-mono text-zinc-300">{natSize.w}×{natSize.h} px</strong>
                  {projected ? (
                    <>
                      {" "}→ Target:{" "}
                      <strong className="font-mono text-emerald-300">
                        {projected.width}×{projected.height} px
                      </strong>
                      {projected.capped ? ` (capped at ${MAX_UPSCALE_SIDE}px / 16 MP)` : ""}
                    </>
                  ) : null}
                </span>
                {resultMeta && resultBlob && (
                  <span className="font-mono text-zinc-300">
                    {resultMeta.label} • {formatBytes(resultBlob.size)} •{" "}
                    {formatDuration(resultMeta.durationMs)}
                  </span>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                <div>
                  <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    Scale Factor
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([2, 4] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setScale(s);
                          clearResult();
                        }}
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          scale === s
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {s}× Enlarge
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    Engine
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEngine("ai");
                        clearResult();
                      }}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        engine === "ai"
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <p className="font-bold">AI (Real-ESRGAN)</p>
                      <p className="text-[10px] opacity-80">4.65 MB cached</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEngine("fast");
                        clearResult();
                      }}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        engine === "fast"
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <p className="font-bold">Instant Bicubic</p>
                      <p className="text-[10px] opacity-80">0 MB download</p>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Format
                    <select
                      value={outputFormat}
                      onChange={(e) => {
                        setOutputFormat(e.target.value as OutputFormat);
                        clearResult();
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="image/png">PNG</option>
                      <option value="image/webp">WebP</option>
                      <option value="image/jpeg">JPG</option>
                    </select>
                  </label>
                  {outputFormat !== "image/png" && (
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Quality ({Math.round(quality * 100)}%)
                      <input
                        type="range"
                        min={40}
                        max={98}
                        value={Math.round(quality * 100)}
                        onChange={(e) => setQuality(Number(e.target.value) / 100)}
                        className="mt-2 accent-emerald-500"
                      />
                    </label>
                  )}
                </div>

                {projected?.capped && (
                  <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Output capped at {MAX_UPSCALE_SIDE}px / 16 MP to protect
                    browser tab memory.
                  </p>
                )}

                {isRunning ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs text-zinc-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                        {progressStage}
                      </span>
                      <span className="font-mono text-[11px]">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        cancelActiveUpscale();
                        setIsRunning(false);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRun()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    <WandSparkles className="h-4 w-4" />
                    Upscale {scale}×
                  </button>
                )}

                <p className="text-[11px] text-zinc-500">
                  AI mode uses tiled <code>realesr-general-x4v3</code> (BSD-3-Clause)
                  in a Web Worker. Weights download once into your browser cache
                  — images never leave your device.
                </p>
              </div>

              {resultUrl && resultBlob && resultMeta && (
                <div className="flex items-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-zinc-900/60 p-3">
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Compare
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-300"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-500 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {sendOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Send upscaled image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send upscaled image to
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
                  onClick={() => handleSend(target.id)}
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

      {compareOpen && sourceUrl && resultUrl && sourceFile && resultMeta && (
        <CompareSlider
          item={{
            id: "upscale-compare",
            name: sourceFile.name,
            width: resultMeta.w,
            height: resultMeta.h,
            originalUrl: sourceUrl,
            resultUrl,
            sizeBytes: sourceFile.size,
            outputSizeBytes: resultBlob?.size,
            durationMs: resultMeta.durationMs,
            metaLabel: resultMeta.label,
          }}
          format={resultMeta.format}
          filenameSuffix={UPSCALE_TOOL.filenameSuffix}
          afterLabel="Upscaled"
          onClose={() => setCompareOpen(false)}
          onDownload={handleDownload}
        />
      )}
    </div>
  );
}
