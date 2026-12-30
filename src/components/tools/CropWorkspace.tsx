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
  AlignCenter,
  ArrowRight,
  Crop as CropIcon,
  Download,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { BatchShell } from "@/components/BatchShell";
import { CompareSlider } from "@/components/CompareSlider";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  CROP_ASPECT_RATIOS,
  clampCropRect,
  computeCenteredAspectCrop,
  cropImageBlob,
  cropImageByAspect,
  naturalToDisplayRect,
  resizeCropWithAspect,
  type CropHandle,
} from "@/lib/image-ops/crop";
import { getGifMetadataFromBytes } from "@/lib/image-ops/gif";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  getImageDimensions,
  isSupportedRasterFile,
  resolveToolOutputMime,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type {
  BatchCropSettings,
  CropAspectPreset,
  CropRect,
  OutputFormat,
  ToolId,
  ToolOutputMime,
} from "@/types/studio";

const CROP_TOOL = getToolById("crop");

const ASPECT_PRESETS: Array<{ id: CropAspectPreset; label: string }> = [
  { id: "free", label: "Free" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
  { id: "3:2", label: "3:2" },
  { id: "2:3", label: "2:3" },
];

const HANDLE_LIST: Array<{ id: CropHandle; className: string }> = [
  { id: "nw", className: "-top-1.5 -left-1.5 cursor-nwse-resize" },
  { id: "n", className: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { id: "ne", className: "-top-1.5 -right-1.5 cursor-nesw-resize" },
  { id: "e", className: "top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize" },
  { id: "se", className: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
  { id: "s", className: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { id: "sw", className: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
  { id: "w", className: "top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize" },
];

type CropMode = "single" | "batch";

export function CropWorkspace() {
  const [mode, setMode] = useState<CropMode>("single");

  const [batchSettings, setBatchSettings] = useState<BatchCropSettings>({
    aspectPreset: "1:1",
    outputFormat: "original",
    quality: 0.92,
  });
  const [batchVersion, setBatchVersion] = useState(0);

  const updateBatch = (patch: Partial<BatchCropSettings>) => {
    setBatchSettings((prev) => ({ ...prev, ...patch }));
    setBatchVersion((v) => v + 1);
  };

  const processBatchFile = useCallback(
    async (file: File, active: BatchCropSettings) => {
      const start = performance.now();
      const res = await cropImageByAspect(
        file,
        file.name,
        active.aspectPreset,
        active.outputFormat,
        active.quality
      );
      return { ...res, durationMs: performance.now() - start };
    },
    []
  );

  const modeSwitcher = (
    <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
      <button
        type="button"
        onClick={() => setMode("single")}
        className={`rounded-lg px-3 py-1.5 font-semibold transition ${
          mode === "single"
            ? "bg-zinc-800 text-emerald-300"
            : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        Visual Cropper
      </button>
      <button
        type="button"
        onClick={() => setMode("batch")}
        className={`rounded-lg px-3 py-1.5 font-semibold transition ${
          mode === "batch"
            ? "bg-zinc-800 text-emerald-300"
            : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        Batch Aspect Crop
      </button>
    </div>
  );

  if (mode === "batch") {
    return (
      <BatchShell<BatchCropSettings>
        tool={CROP_TOOL}
        settings={batchSettings}
        settingsVersion={batchVersion}
        headline="Batch crop by aspect ratio."
        subheadline="Apply a uniform centered crop across photos and animated GIFs locally in your browser."
        afterLabel="Cropped"
        zipFilename="clearcut_cropped.zip"
        processFile={processBatchFile}
        reprocessDebounceMs={220}
        controls={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {modeSwitcher}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                {ASPECT_PRESETS.filter((p) => p.id !== "free").map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateBatch({
                        aspectPreset: preset.id as Exclude<
                          CropAspectPreset,
                          "free"
                        >,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      batchSettings.aspectPreset === preset.id
                        ? "bg-zinc-800 text-emerald-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <select
                value={batchSettings.outputFormat}
                onChange={(e) =>
                  updateBatch({
                    outputFormat: e.target.value as OutputFormat | "original",
                  })
                }
                aria-label="Output format"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:outline-none"
              >
                <option value="original">Keep original</option>
                <option value="image/png">PNG</option>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPG</option>
              </select>
            </div>
          </div>
        }
      />
    );
  }

  return <SingleVisualCropper modeSwitcher={modeSwitcher} />;
}

function SingleVisualCropper({
  modeSwitcher,
}: {
  modeSwitcher: React.ReactNode;
}) {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isAnimatedGif, setIsAnimatedGif] = useState(false);
  const [gifFrameCount, setGifFrameCount] = useState(1);

  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>("free");
  const [cropRect, setCropRect] = useState<CropRect>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });
  const [outputFormat, setOutputFormat] = useState<OutputFormat | "original">(
    "original"
  );
  const [quality, setQuality] = useState(0.92);

  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFormat, setResultFormat] = useState<ToolOutputMime>("image/png");
  const [resultDims, setResultDims] = useState<{ w: number; h: number } | null>(
    null
  );
  const [resultDurationMs, setResultDurationMs] = useState<number | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const dragStateRef = useRef<{
    handle: CropHandle;
    startClientX: number;
    startClientY: number;
    startRect: CropRect;
  } | null>(null);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    resultUrlRef.current = resultUrl;
  }, [resultUrl]);

  useEffect(() => {
    return () => {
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
    setResultDims(null);
    setResultDurationMs(null);
  }, []);

  const loadFile = useCallback(
    async (file: File) => {
      if (!isSupportedRasterFile(file)) {
        setErrorMsg("Please select a JPG, PNG, WebP, or GIF image.");
        return;
      }

      setErrorMsg(null);
      clearResult();

      let w = 0;
      let h = 0;
      let animated = false;
      let frames = 1;

      if (file.type.toLowerCase() === "image/gif" || /\.gif$/i.test(file.name)) {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const meta = getGifMetadataFromBytes(bytes);
          if (meta) {
            w = meta.width;
            h = meta.height;
            animated = meta.numFrames > 1;
            frames = meta.numFrames;
          }
        } catch {
          // Fall through to browser decode
        }
      }

      if (w <= 0 || h <= 0) {
        try {
          const dims = await getImageDimensions(file);
          w = dims.width;
          h = dims.height;
        } catch {
          setErrorMsg("Could not read image dimensions.");
          return;
        }
      }

      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      setSourceFile(file);
      setSourceUrl(url);
      setNatSize({ w, h });
      setIsAnimatedGif(animated);
      setGifFrameCount(frames);
      setAspectPreset("free");
      setCropRect({ x: 0, y: 0, width: w, height: h });
    },
    [clearResult]
  );

  // Consume "Send To..." handoff
  const handoffDoneRef = useRef(false);
  useEffect(() => {
    if (handoffDoneRef.current) return;
    handoffDoneRef.current = true;
    const files = consumeHandoff("crop");
    if (files.length > 0) {
      const t = setTimeout(() => {
        void loadFile(files[0]);
      }, 0);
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

  // Track rendered image box size for natural <-> display mapping
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    const update = () => {
      setDisplaySize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sourceUrl]);

  const applyAspectPreset = (preset: CropAspectPreset) => {
    setAspectPreset(preset);
    if (natSize.w <= 0 || natSize.h <= 0) return;
    const ratio = CROP_ASPECT_RATIOS[preset];
    setCropRect(computeCenteredAspectCrop(natSize.w, natSize.h, ratio));
    clearResult();
  };

  const handlePointerStart = (
    handle: CropHandle,
    e: ReactPointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startRect: cropRect,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || displaySize.w <= 0 || displaySize.h <= 0) return;
    const dxNat = ((e.clientX - drag.startClientX) / displaySize.w) * natSize.w;
    const dyNat = ((e.clientY - drag.startClientY) / displaySize.h) * natSize.h;
    const next = resizeCropWithAspect(
      drag.startRect,
      drag.handle,
      dxNat,
      dyNat,
      natSize.w,
      natSize.h,
      CROP_ASPECT_RATIOS[aspectPreset],
      16
    );
    setCropRect(next);
  };

  const handlePointerEnd = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      clearResult();
    }
  };

  const handleStageKeyDown = (e: React.KeyboardEvent) => {
    if (!sourceFile || natSize.w <= 0) return;
    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = -step;
    else if (e.key === "ArrowDown") dy = step;
    else return;

    e.preventDefault();
    clearResult();
    setCropRect((prev) =>
      clampCropRect(
        { ...prev, x: prev.x + dx, y: prev.y + dy },
        natSize.w,
        natSize.h,
        16
      )
    );
  };

  const handleApplyCrop = async () => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    clearResult();
    const startedAt = performance.now();
    try {
      const res = await cropImageBlob(
        sourceFile,
        sourceFile.name,
        cropRect,
        outputFormat,
        quality
      );
      const durationMs = performance.now() - startedAt;
      const actualFormat = resolveToolOutputMime(res.blob, res.format);
      const url = URL.createObjectURL(res.blob);
      setResultBlob(res.blob);
      setResultUrl(url);
      setResultFormat(actualFormat);
      setResultDims({ w: res.width, h: res.height });
      setResultDurationMs(durationMs);

      addHistoryItem({
        toolId: CROP_TOOL.id,
        toolLabel: CROP_TOOL.shortName,
        name: sourceFile.name,
        sizeBytes: sourceFile.size,
        width: res.width,
        height: res.height,
        originalBlob: sourceFile,
        outputBlob: res.blob,
        outputFormat: actualFormat,
        filenameSuffix: CROP_TOOL.filenameSuffix,
        durationMs,
        metaLabel: res.metaLabel,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Crop failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownload = () => {
    if (!resultBlob || !sourceFile) return;
    const filename = buildOutputFilename(
      sourceFile.name,
      resultFormat,
      undefined,
      CROP_TOOL.filenameSuffix
    );
    triggerBlobDownload(resultBlob, filename);
  };

  const handleSend = (targetToolId: ToolId) => {
    if (!resultBlob || !sourceFile) return;
    const filename = buildOutputFilename(
      sourceFile.name,
      resultFormat,
      undefined,
      CROP_TOOL.filenameSuffix
    );
    setSendOpen(false);
    sendToTool(targetToolId, [blobToFile(resultBlob, filename)]);
  };

  const sendTargets = useMemo(() => getSendToTargets("crop"), []);

  const displayRect = useMemo(() => {
    if (displaySize.w <= 0 || natSize.w <= 0) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }
    return naturalToDisplayRect(
      cropRect,
      displaySize.w,
      displaySize.h,
      natSize.w,
      natSize.h
    );
  }, [cropRect, displaySize, natSize]);

  // Close Send modal on Escape
  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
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
        subtitle={CROP_TOOL.name}
        showPrivacyBadge={!sourceFile}
        desktopActions={
          sourceFile ? (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-800 sm:inline-flex"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Change Image
              </button>
              <button
                type="button"
                onClick={() => {
                  clearResult();
                  if (sourceUrlRef.current) {
                    URL.revokeObjectURL(sourceUrlRef.current);
                    sourceUrlRef.current = null;
                  }
                  setSourceFile(null);
                  setSourceUrl(null);
                }}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-400 transition hover:text-zinc-200 sm:inline-flex"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </>
          ) : undefined
        }
      />

      <main className="cc-container py-6 sm:py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
          {modeSwitcher}
          {sourceFile && (
            <span className="font-mono text-[11px] text-zinc-400">
              {sourceFile.name} • {natSize.w}×{natSize.h}
              {isAnimatedGif ? ` • Animated GIF (${gifFrameCount}f)` : ""}
            </span>
          )}
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {!sourceUrl ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Crop with pixel precision.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Drag corner handles, snap to aspect presets, nudge with arrow
              keys, or crop animated GIF frames directly in your browser.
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
                isDraggingFile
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
                JPG, PNG, WebP, or GIF — drop, browse, or{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>
              </p>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Visual Interactive Stage */}
            <div className="flex flex-col gap-3 lg:col-span-2">
              <div
                tabIndex={0}
                onKeyDown={handleStageKeyDown}
                aria-label="Interactive crop canvas. Use arrow keys to nudge the selection."
                className="checkerboard flex min-h-[300px] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <div className="relative inline-block max-w-full select-none touch-none">
                  <img
                    ref={imgRef}
                    src={sourceUrl}
                    alt="Crop source"
                    draggable={false}
                    onLoad={() => {
                      if (imgRef.current) {
                        setDisplaySize({
                          w: imgRef.current.clientWidth,
                          h: imgRef.current.clientHeight,
                        });
                      }
                    }}
                    className="block max-h-[65vh] max-w-full object-contain"
                  />

                  {displaySize.w > 0 && (
                    <>
                      {/* Dimmed exterior via box-shadow on crop rectangle */}
                      <div
                        onPointerDown={(e) => handlePointerStart("move", e)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerEnd}
                        onPointerCancel={handlePointerEnd}
                        style={{
                          left: `${displayRect.x}px`,
                          top: `${displayRect.y}px`,
                          width: `${displayRect.width}px`,
                          height: `${displayRect.height}px`,
                          boxShadow: "0 0 0 9999px rgba(9, 9, 11, 0.68)",
                        }}
                        className="absolute cursor-move border-2 border-emerald-400 touch-none"
                      >
                        {/* Rule of thirds grid */}
                        <div className="pointer-events-none absolute inset-0">
                          <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
                          <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
                          <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
                          <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
                        </div>

                        {/* 8 Drag Handles */}
                        {HANDLE_LIST.map((h) => (
                          <div
                            key={h.id}
                            onPointerDown={(e) => handlePointerStart(h.id, e)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerEnd}
                            onPointerCancel={handlePointerEnd}
                            className={`absolute h-3.5 w-3.5 rounded-sm border border-zinc-950 bg-emerald-400 shadow touch-none ${h.className}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-zinc-500">
                Tip: click the stage and use Arrow keys (Shift = 10 px) to nudge
                the crop box. Export always uses natural pixel coordinates.
              </p>
            </div>

            {/* Controls Sidebar */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Aspect Ratio
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {ASPECT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyAspectPreset(preset.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        aspectPreset === preset.id
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <h3 className="mt-2 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Coordinates (natural px)
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: "x", label: "X", max: Math.max(0, natSize.w - 1) },
                      { key: "y", label: "Y", max: Math.max(0, natSize.h - 1) },
                      { key: "width", label: "Width", max: natSize.w },
                      { key: "height", label: "Height", max: natSize.h },
                    ] as const
                  ).map((field) => (
                    <label
                      key={field.key}
                      className="flex flex-col gap-1 text-[11px] text-zinc-400"
                    >
                      {field.label}
                      <input
                        type="number"
                        min={field.key === "x" || field.key === "y" ? 0 : 1}
                        max={field.max}
                        value={Math.round(cropRect[field.key])}
                        onChange={(e) => {
                          clearResult();
                          const val = Number(e.target.value);
                          setCropRect((prev) =>
                            clampCropRect(
                              { ...prev, [field.key]: val },
                              natSize.w,
                              natSize.h,
                              1
                            )
                          );
                        }}
                        className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearResult();
                      setCropRect((prev) =>
                        clampCropRect(
                          {
                            ...prev,
                            x: Math.floor((natSize.w - prev.width) / 2),
                            y: Math.floor((natSize.h - prev.height) / 2),
                          },
                          natSize.w,
                          natSize.h,
                          1
                        )
                      );
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                    Center
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAspectPreset("free")}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                </div>

                {!isAnimatedGif && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Format
                      <select
                        value={outputFormat}
                        onChange={(e) => {
                          clearResult();
                          setOutputFormat(
                            e.target.value as OutputFormat | "original"
                          );
                        }}
                        className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                      >
                        <option value="original">Keep original</option>
                        <option value="image/png">PNG</option>
                        <option value="image/webp">WebP</option>
                        <option value="image/jpeg">JPG</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Quality ({Math.round(quality * 100)}%)
                      <input
                        type="range"
                        min={30}
                        max={98}
                        value={Math.round(quality * 100)}
                        onChange={(e) => {
                          clearResult();
                          setQuality(Number(e.target.value) / 100);
                        }}
                        className="mt-2 accent-emerald-500"
                      />
                    </label>
                  </div>
                )}

                {isAnimatedGif && (
                  <p className="text-[11px] text-emerald-300/80">
                    Animated GIF detected ({gifFrameCount} frames). All frames
                    will be cropped while preserving delays &amp; transparency.
                  </p>
                )}

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleApplyCrop()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CropIcon className="h-4 w-4" />
                  )}
                  Apply Crop ({cropRect.width}×{cropRect.height})
                </button>
              </div>

              {resultUrl && resultBlob && (
                <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-zinc-900/60 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-300">
                      Cropped Output
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {resultDims ? `${resultDims.w}×${resultDims.h} · ` : ""}
                      {formatBytes(resultBlob.size)}
                      {resultDurationMs !== null
                        ? ` · ${formatDuration(resultDurationMs)}`
                        : ""}
                    </span>
                  </div>
                  <div className="checkerboard flex items-center justify-center overflow-hidden rounded-xl border border-zinc-800 p-2">
                    <img
                      src={resultUrl}
                      alt="Cropped output preview"
                      className="max-h-56 w-auto object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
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
          aria-label="Send cropped image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send cropped image to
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

      {compareOpen && sourceUrl && resultUrl && sourceFile && (
        <CompareSlider
          item={{
            id: "crop-preview",
            name: sourceFile.name,
            width: resultDims?.w,
            height: resultDims?.h,
            originalUrl: sourceUrl,
            resultUrl,
            sizeBytes: sourceFile.size,
            outputSizeBytes: resultBlob?.size,
            durationMs: resultDurationMs ?? undefined,
            metaLabel: `${cropRect.width}×${cropRect.height}`,
          }}
          format={resultFormat}
          filenameSuffix={CROP_TOOL.filenameSuffix}
          afterLabel="Cropped"
          onClose={() => setCompareOpen(false)}
          onDownload={() => handleDownload()}
        />
      )}
    </div>
  );
}
