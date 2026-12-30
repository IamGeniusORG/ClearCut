"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  Film,
  GripVertical,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Square,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { BatchShell } from "@/components/BatchShell";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  cancelActiveConvertWorker,
  runConvertFromJpg,
  runCreateAnimatedGif,
} from "@/lib/image-ops/convert-client";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  getImageDimensions,
  isSupportedRasterFile,
  triggerBlobDownload,
} from "@/lib/media-utils";
import type {
  AnimatedGifSettings,
  ConvertFromJpgSettings,
  ConvertFromJpgTarget,
  GifFitMode,
  ToolId,
} from "@/types/studio";

const CONVERT_FROM_JPG_TOOL = getToolById("convert-from-jpg");
const MAX_ANIMATED_SIDE = 1200;
const MIN_ANIMATED_SIDE = 64;
const RECOMMENDED_FRAME_WARN = 60;

type ActiveTab = "batch" | "animated";

interface GifFrameItem {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  previewUrl: string;
  delayMs: number;
}

export function ConvertFromJpgWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("batch");

  // Batch Convert state
  const [batchSettings, setBatchSettings] = useState<ConvertFromJpgSettings>({
    targetFormat: "image/png",
    quality: 0.9,
    gifColors: 128,
  });
  const [settingsVersion, setSettingsVersion] = useState(0);

  const updateBatchSettings = (patch: Partial<ConvertFromJpgSettings>) => {
    setBatchSettings((prev) => ({ ...prev, ...patch }));
    setSettingsVersion((v) => v + 1);
  };

  const processBatchFile = useCallback(
    async (file: File, active: ConvertFromJpgSettings) => {
      return runConvertFromJpg(file, active);
    },
    []
  );

  const tabSwitcher = (
    <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
      <button
        type="button"
        onClick={() => setActiveTab("batch")}
        className={`rounded-lg px-3 py-1.5 font-semibold transition ${
          activeTab === "batch"
            ? "bg-zinc-800 text-emerald-300"
            : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        Batch Convert
      </button>
      <button
        type="button"
        onClick={() => setActiveTab("animated")}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
          activeTab === "animated"
            ? "bg-zinc-800 text-emerald-300"
            : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        <Film className="h-3.5 w-3.5" />
        Create Animated GIF
      </button>
    </div>
  );

  if (activeTab === "animated") {
    return <AnimatedGifBuilder tabSwitcher={tabSwitcher} />;
  }

  return (
    <BatchShell<ConvertFromJpgSettings>
      tool={CONVERT_FROM_JPG_TOOL}
      settings={batchSettings}
      settingsVersion={settingsVersion}
      headline="Convert JPGs to PNG, WebP, or GIF."
      subheadline="Batch convert JPG, PNG, and WebP files locally—or switch to Create Animated GIF to combine multiple frames into one looping animation."
      afterLabel="Converted"
      zipFilename="clearcut_from_jpg.zip"
      processFile={processBatchFile}
      reprocessDebounceMs={220}
      emptyTopSlot={tabSwitcher}
      controls={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {tabSwitcher}

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-zinc-400">
                Output
                <select
                  value={batchSettings.targetFormat}
                  onChange={(e) =>
                    updateBatchSettings({
                      targetFormat: e.target.value as ConvertFromJpgTarget,
                    })
                  }
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:outline-none"
                >
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WebP</option>
                  <option value="image/gif">Single-frame GIF</option>
                </select>
              </label>

              {batchSettings.targetFormat === "image/webp" && (
                <label className="flex items-center gap-2 text-xs text-zinc-400">
                  Quality
                  <input
                    type="range"
                    min={20}
                    max={98}
                    value={Math.round(batchSettings.quality * 100)}
                    onChange={(e) =>
                      updateBatchSettings({
                        quality: Number(e.target.value) / 100,
                      })
                    }
                    className="w-24 accent-emerald-500"
                  />
                  <span className="w-9 font-mono text-[11px] text-zinc-200">
                    {Math.round(batchSettings.quality * 100)}%
                  </span>
                </label>
              )}

              {batchSettings.targetFormat === "image/gif" && (
                <label className="flex items-center gap-2 text-xs text-zinc-400">
                  GIF Colors
                  <select
                    value={batchSettings.gifColors}
                    onChange={(e) =>
                      updateBatchSettings({ gifColors: Number(e.target.value) })
                    }
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                  >
                    <option value={256}>256</option>
                    <option value={128}>128</option>
                    <option value={64}>64</option>
                    <option value={32}>32</option>
                  </select>
                </label>
              )}
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">
            Safari browsers that cannot encode WebP automatically fall back to PNG cleanly without failing.
          </p>
        </div>
      }
    />
  );
}

function AnimatedGifBuilder({
  tabSwitcher,
}: {
  tabSwitcher: React.ReactNode;
}) {
  const { addHistoryItem, sendToTool } = useSession();

  const [frames, setFrames] = useState<GifFrameItem[]>([]);
  const [settings, setSettings] = useState<AnimatedGifSettings>({
    width: 640,
    height: 480,
    fit: "contain",
    matteColor: "#09090b",
    loopCount: 0,
    globalDelayMs: 500,
    colors: 128,
  });

  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [dragFrameId, setDragFrameId] = useState<string | null>(null);
  const [isEncoding, setIsEncoding] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultDurationMs, setResultDurationMs] = useState<number | null>(null);
  const [sendOpen, setSendOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const framesRef = useRef<GifFrameItem[]>([]);
  const resultUrlRef = useRef<string | null>(null);
  const seededDimsRef = useRef(false);

  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  useEffect(() => {
    resultUrlRef.current = resultUrl;
  }, [resultUrl]);

  // Revoke only this component's local frame & preview URLs on unmount
  useEffect(() => {
    return () => {
      cancelActiveConvertWorker();
      for (const frame of framesRef.current) {
        URL.revokeObjectURL(frame.previewUrl);
      }
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current);
      }
    };
  }, []);

  const clearResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResultUrl(null);
    setResultBlob(null);
    setResultDurationMs(null);
  }, []);

  const addFrameFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const valid = Array.from(fileList).filter((f) =>
        isSupportedRasterFile(f)
      );
      if (valid.length === 0) return;

      const added: GifFrameItem[] = [];
      for (const file of valid) {
        let width: number | undefined;
        let height: number | undefined;
        try {
          const dims = await getImageDimensions(file);
          width = dims.width;
          height = dims.height;
        } catch {
          // Non-fatal
        }
        added.push({
          id: crypto.randomUUID(),
          file,
          name: file.name || `frame-${Date.now()}.png`,
          sizeBytes: file.size,
          width,
          height,
          previewUrl: URL.createObjectURL(file),
          delayMs: settings.globalDelayMs,
        });
      }

      if (!seededDimsRef.current && added[0]?.width && added[0]?.height) {
        seededDimsRef.current = true;
        const firstW = added[0].width;
        const firstH = added[0].height;
        const scale = Math.min(1, 640 / firstW, 640 / firstH);
        setSettings((prev) => ({
          ...prev,
          width: Math.max(MIN_ANIMATED_SIDE, Math.round(firstW * scale)),
          height: Math.max(MIN_ANIMATED_SIDE, Math.round(firstH * scale)),
        }));
      }

      clearResult();
      setErrorMsg(null);
      setFrames((prev) => [...prev, ...added]);
    },
    [clearResult, settings.globalDelayMs]
  );

  // Clipboard paste (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        void addFrameFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFrameFiles]);

  const moveFrame = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= frames.length) return;
    clearResult();
    setFrames((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const reverseFrames = () => {
    if (frames.length < 2) return;
    clearResult();
    setFrames((prev) => [...prev].reverse());
  };

  const duplicateFrame = (index: number) => {
    const src = frames[index];
    if (!src) return;
    clearResult();
    const copy: GifFrameItem = {
      ...src,
      id: crypto.randomUUID(),
      // Allocate an independent object URL so deleting either frame never breaks the other
      previewUrl: URL.createObjectURL(src.file),
    };
    setFrames((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const handleFrameDrop = (targetId: string, e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFiles(false);
    if (!dragFrameId || dragFrameId === targetId) {
      setDragFrameId(null);
      return;
    }
    clearResult();
    setFrames((prev) => {
      const fromIdx = prev.findIndex((f) => f.id === dragFrameId);
      const toIdx = prev.findIndex((f) => f.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
    setDragFrameId(null);
  };

  const removeFrame = (id: string) => {
    clearResult();
    setFrames((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((f) => f.id !== id);
      if (next.length === 0) seededDimsRef.current = false;
      return next;
    });
  };

  const clearAllFrames = () => {
    cancelActiveConvertWorker();
    setIsEncoding(false);
    clearResult();
    for (const f of framesRef.current) URL.revokeObjectURL(f.previewUrl);
    setFrames([]);
    seededDimsRef.current = false;
    setErrorMsg(null);
  };

  const applyGlobalDelay = (delayMs: number) => {
    const clamped = Math.max(40, Math.min(10000, Math.round(delayMs)));
    setSettings((prev) => ({ ...prev, globalDelayMs: clamped }));
    setFrames((prev) => prev.map((f) => ({ ...f, delayMs: clamped })));
    clearResult();
  };

  const handleEncode = async () => {
    if (frames.length < 2 || isEncoding) return;
    setIsEncoding(true);
    setErrorMsg(null);
    setProgressPct(0);
    setProgressStage("Preparing frames");
    clearResult();

    const safeW = Math.max(
      MIN_ANIMATED_SIDE,
      Math.min(MAX_ANIMATED_SIDE, Math.round(settings.width))
    );
    const safeH = Math.max(
      MIN_ANIMATED_SIDE,
      Math.min(MAX_ANIMATED_SIDE, Math.round(settings.height))
    );

    try {
      const res = await runCreateAnimatedGif(
        frames.map((f) => ({ blob: f.file, delayMs: f.delayMs })),
        { ...settings, width: safeW, height: safeH },
        (pct, stage) => {
          setProgressPct(pct);
          setProgressStage(stage);
        }
      );

      const url = URL.createObjectURL(res.blob);
      setResultBlob(res.blob);
      setResultUrl(url);
      setResultDurationMs(res.durationMs);

      addHistoryItem({
        toolId: CONVERT_FROM_JPG_TOOL.id,
        toolLabel: "Animated GIF",
        name: `animated_${frames.length}frames.gif`,
        sizeBytes: frames.reduce((acc, f) => acc + f.sizeBytes, 0),
        width: res.width,
        height: res.height,
        originalBlob: frames[0].file,
        outputBlob: res.blob,
        outputFormat: "image/gif",
        filenameSuffix: "_animated",
        durationMs: res.durationMs,
        metaLabel: `${frames.length} frames`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to encode animated GIF."
      );
    } finally {
      setIsEncoding(false);
    }
  };

  const handleSendGif = (targetToolId: ToolId) => {
    if (!resultBlob) return;
    setSendOpen(false);
    sendToTool(targetToolId, [blobToFile(resultBlob, "clearcut_animated.gif")]);
  };

  const sendTargets = useMemo(
    () => getSendToTargets("convert-from-jpg"),
    []
  );

  const showMemoryWarning =
    frames.length > RECOMMENDED_FRAME_WARN ||
    settings.width > 800 ||
    settings.height > 800;

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100"
      onDragOver={(e) => {
        if (!dragFrameId) {
          e.preventDefault();
          setIsDraggingFiles(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={(e) => {
        if (!dragFrameId) {
          e.preventDefault();
          setIsDraggingFiles(false);
          if (e.dataTransfer.files.length > 0) {
            void addFrameFiles(e.dataTransfer.files);
          }
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void addFrameFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <SiteHeader
        subtitle="Create Animated GIF"
        showPrivacyBadge={frames.length === 0}
        desktopActions={
          frames.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-800 sm:inline-flex"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Frames
              </button>
              <button
                type="button"
                onClick={clearAllFrames}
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
          {tabSwitcher}

          {frames.length > 0 && (
            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={clearAllFrames}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          )}
        </div>

        {frames.length === 0 ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Build an animated GIF locally.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Upload multiple JPG, PNG, or WebP images, reorder frames, set
              timing and loop count, and encode privately inside a Web Worker.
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
                isDraggingFiles
                  ? "border-emerald-400 bg-emerald-500/10"
                  : "border-zinc-800 bg-zinc-900/35 hover:border-zinc-600 hover:bg-zinc-900/60"
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <UploadCloud className="h-7 w-7" />
              </div>
              <span className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">
                <ImagePlus className="h-4 w-4" />
                Select Frame Images
              </span>
              <p className="mt-4 text-xs text-zinc-400">
                Add 2 or more images — drag &amp; drop, browse, or{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>
              </p>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Left: Frames List */}
            <div className="flex flex-col gap-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-200">
                  Frames ({frames.length})
                  <span className="ml-2 font-mono text-xs font-normal text-emerald-300/90">
                    {formatDuration(
                      frames.reduce((sum, f) => sum + f.delayMs, 0)
                    )}{" "}
                    total
                  </span>
                  <span className="ml-2 hidden text-xs font-normal text-zinc-500 sm:inline">
                    Drag or use arrows to reorder
                  </span>
                </h2>
                {frames.length >= 2 && (
                  <button
                    type="button"
                    onClick={reverseFrames}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Reverse
                  </button>
                )}
              </div>

              {showMemoryWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Large frame count or canvas size may encode slowly on mobile
                    devices. Keep width/height ≤ 800px and ≤{" "}
                    {RECOMMENDED_FRAME_WARN} frames for snappy performance.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {frames.map((frame, index) => (
                  <div
                    key={frame.id}
                    draggable
                    onDragStart={() => setDragFrameId(frame.id)}
                    onDragEnd={() => setDragFrameId(null)}
                    onDragOver={(e) => {
                      if (dragFrameId) e.preventDefault();
                    }}
                    onDrop={(e) => handleFrameDrop(frame.id, e)}
                    className={`flex items-center gap-3 rounded-2xl border bg-zinc-900/50 p-2.5 transition ${
                      dragFrameId === frame.id
                        ? "border-emerald-400 opacity-60"
                        : "border-zinc-800/80 hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex shrink-0 flex-col items-center gap-0.5 text-zinc-500">
                      <GripVertical className="h-4 w-4 cursor-grab" />
                      <span className="font-mono text-[10px]">
                        {index + 1}
                      </span>
                    </div>

                    <div className="checkerboard h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-800">
                      <img
                        src={frame.previewUrl}
                        alt={frame.name}
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        title={frame.name}
                        className="truncate text-xs font-semibold text-zinc-100"
                      >
                        {frame.name}
                      </p>
                      <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                        Delay
                        <input
                          type="number"
                          min={40}
                          max={10000}
                          step={50}
                          value={frame.delayMs}
                          onChange={(e) => {
                            const nextVal = Math.max(
                              40,
                              Math.min(10000, Number(e.target.value) || 40)
                            );
                            clearResult();
                            setFrames((prev) =>
                              prev.map((f) =>
                                f.id === frame.id
                                  ? { ...f, delayMs: nextVal }
                                  : f
                              )
                            );
                          }}
                          className="w-16 rounded-lg border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200 focus:border-emerald-500 focus:outline-none"
                        />
                        ms
                      </label>
                    </div>

                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveFrame(index, -1)}
                        aria-label={`Move frame ${index + 1} up`}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 transition hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === frames.length - 1}
                        onClick={() => moveFrame(index, 1)}
                        aria-label={`Move frame ${index + 1} down`}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 transition hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateFrame(index)}
                        aria-label={`Duplicate frame ${index + 1}`}
                        title="Duplicate frame"
                        className="rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 transition hover:border-emerald-500/40 hover:text-emerald-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFrame(frame.id)}
                        aria-label={`Remove frame ${index + 1}`}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Settings + Live Preview */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  GIF Settings
                </h3>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Width (px)
                    <input
                      type="number"
                      min={MIN_ANIMATED_SIDE}
                      max={MAX_ANIMATED_SIDE}
                      value={settings.width}
                      onChange={(e) => {
                        clearResult();
                        setSettings((prev) => ({
                          ...prev,
                          width: Math.max(
                            MIN_ANIMATED_SIDE,
                            Math.min(
                              MAX_ANIMATED_SIDE,
                              Number(e.target.value) || MIN_ANIMATED_SIDE
                            )
                          ),
                        }));
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Height (px)
                    <input
                      type="number"
                      min={MIN_ANIMATED_SIDE}
                      max={MAX_ANIMATED_SIDE}
                      value={settings.height}
                      onChange={(e) => {
                        clearResult();
                        setSettings((prev) => ({
                          ...prev,
                          height: Math.max(
                            MIN_ANIMATED_SIDE,
                            Math.min(
                              MAX_ANIMATED_SIDE,
                              Number(e.target.value) || MIN_ANIMATED_SIDE
                            )
                          ),
                        }));
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Fit Mode
                    <select
                      value={settings.fit}
                      onChange={(e) => {
                        clearResult();
                        setSettings((prev) => ({
                          ...prev,
                          fit: e.target.value as GifFitMode,
                        }));
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    >
                      <option value="contain">Contain (letterbox)</option>
                      <option value="cover">Cover (crop center)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Matte Color
                    <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1">
                      <input
                        type="color"
                        value={settings.matteColor}
                        onChange={(e) => {
                          clearResult();
                          setSettings((prev) => ({
                            ...prev,
                            matteColor: e.target.value,
                          }));
                        }}
                        className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[11px] text-zinc-300">
                        {settings.matteColor.toUpperCase()}
                      </span>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Loop Count
                    <select
                      value={settings.loopCount}
                      onChange={(e) => {
                        clearResult();
                        setSettings((prev) => ({
                          ...prev,
                          loopCount: Number(e.target.value),
                        }));
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    >
                      <option value={0}>Infinite</option>
                      <option value={1}>Loop 1x</option>
                      <option value={2}>Loop 2x</option>
                      <option value={3}>Loop 3x</option>
                      <option value={-1}>Play once</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Colors
                    <select
                      value={settings.colors}
                      onChange={(e) => {
                        clearResult();
                        setSettings((prev) => ({
                          ...prev,
                          colors: Number(e.target.value),
                        }));
                      }}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
                    >
                      <option value={256}>256 colors</option>
                      <option value={128}>128 colors</option>
                      <option value={64}>64 colors</option>
                      <option value={32}>32 colors</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-end gap-2">
                  <label className="flex flex-1 flex-col gap-1 text-[11px] text-zinc-400">
                    Global Delay (ms)
                    <input
                      type="number"
                      min={40}
                      max={10000}
                      step={50}
                      value={settings.globalDelayMs}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          globalDelayMs: Math.max(
                            40,
                            Math.min(10000, Number(e.target.value) || 40)
                          ),
                        }))
                      }
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => applyGlobalDelay(settings.globalDelayMs)}
                    className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
                  >
                    Apply all
                  </button>
                </div>

                {errorMsg && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {errorMsg}
                  </p>
                )}

                {isEncoding ? (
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
                        cancelActiveConvertWorker();
                        setIsEncoding(false);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={frames.length < 2}
                    onClick={() => void handleEncode()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <Film className="h-4 w-4" />
                    {frames.length < 2
                      ? "Add at least 2 frames"
                      : "Create Animated GIF"}
                  </button>
                )}
              </div>

              {resultUrl && resultBlob && (
                <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-zinc-900/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-300">
                      Live Preview
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {formatBytes(resultBlob.size)}
                      {resultDurationMs !== null
                        ? ` · ${formatDuration(resultDurationMs)}`
                        : ""}
                    </span>
                  </div>

                  <div className="checkerboard flex items-center justify-center overflow-hidden rounded-xl border border-zinc-800 p-2">
                    <img
                      src={resultUrl}
                      alt="Generated animated GIF preview"
                      className="max-h-72 w-auto object-contain"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSendOpen(true)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send To
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerBlobDownload(resultBlob, "clearcut_animated.gif")
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download GIF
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
          aria-label="Send animated GIF to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send GIF to another tool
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
            <div className="flex flex-col gap-1">
              {sendTargets.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => handleSendGif(target.id)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-zinc-200 transition hover:bg-zinc-900 hover:text-emerald-300"
                >
                  <div>
                    <p className="font-semibold">{target.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {target.acceptedLabel}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-zinc-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
