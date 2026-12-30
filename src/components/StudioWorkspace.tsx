"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileArchive,
  ImagePlus,
  Loader2,
  Plus,
  RotateCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { CompareSlider } from "@/components/CompareSlider";
import { useSession } from "@/components/SessionProvider";
import {
  getDefaultModelQuality,
  preloadSegmentationModel,
  prepareImageForProcessing,
  renderCompositeBlob,
  runSegmentation,
} from "@/lib/bg-remover";
import { getSendToTargets } from "@/lib/tools-registry";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  resolveBlobFormat,
  triggerBlobDownload,
  yieldToMainThread,
} from "@/lib/media-utils";
import { buildOutputFilename, createResultsZip } from "@/lib/zip-export";
import type {
  BackgroundSettings,
  ImageJob,
  ModelQuality,
  OutputFormat,
  ToolId,
} from "@/types/studio";

const PRECISION_OPTIONS: Array<{
  id: ModelQuality;
  label: string;
  hint: string;
}> = [
  {
    id: "isnet_quint8",
    label: "Fast",
    hint: "Quickest processing — ideal for mobile and clean shots",
  },
  {
    id: "isnet_fp16",
    label: "Balanced",
    hint: "Recommended accuracy & speed for general photos",
  },
  {
    id: "isnet",
    label: "High Detail",
    hint: "Extra edge precision for hair, fur, and fine textures",
  },
];

const COLOR_PRESETS = [
  { label: "White", hex: "#ffffff" },
  { label: "Black", hex: "#09090b" },
  { label: "Soft Gray", hex: "#e4e4e7" },
  { label: "Cobalt", hex: "#2563eb" },
];

type FilterTab = "all" | "done" | "queued" | "error";

function isSupportedImageFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime.startsWith("image/") && mime !== "image/svg+xml") return true;
  return /\.(jpe?g|png|webp|heic|heif|avif|bmp)$/i.test(file.name);
}

function revokeJobUrls(job: ImageJob) {
  URL.revokeObjectURL(job.originalUrl);
  if (job.resultUrl) URL.revokeObjectURL(job.resultUrl);
}

export function StudioWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [jobs, setJobs] = useState<ImageJob[]>([]);
  const [model, setModel] = useState<ModelQuality>("isnet_fp16");
  const [background, setBackground] = useState<BackgroundSettings>({
    mode: "transparent",
    color: "#ffffff",
  });
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConvertingFormat, setIsConvertingFormat] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [inspectedJobId, setInspectedJobId] = useState<string | null>(null);
  const [sendMenuJobId, setSendMenuJobId] = useState<string | null>(null);
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsPopoverRef = useRef<HTMLDivElement>(null);
  const abortRequestedRef = useRef(false);
  const queueRunningRef = useRef(false);
  const userSelectedModelRef = useRef(false);
  const autoFilledForJpgRef = useRef(false);
  const recomputeVersionRef = useRef(0);

  // Synchronous ref mirrors for async queue, format switching, & cleanup
  const jobsRef = useRef<ImageJob[]>([]);
  const settingsRef = useRef({ model, background, outputFormat });

  useEffect(() => {
    settingsRef.current = { model, background, outputFormat };
  }, [model, background, outputFormat]);

  const updateJobs = useCallback(
    (updater: (prev: ImageJob[]) => ImageJob[]) => {
      const next = updater(jobsRef.current);
      jobsRef.current = next;
      setJobs(next);
    },
    []
  );

  // Select optimal mobile/desktop precision and warm up AI model in background
  useEffect(() => {
    const timer = setTimeout(() => {
      const smartModel = userSelectedModelRef.current
        ? settingsRef.current.model
        : getDefaultModelQuality();

      if (
        !userSelectedModelRef.current &&
        smartModel !== settingsRef.current.model
      ) {
        settingsRef.current = { ...settingsRef.current, model: smartModel };
        setModel(smartModel);
      }

      void preloadSegmentationModel(smartModel);
    }, 150);

    return () => clearTimeout(timer);
  }, []);

  // Close precision popover on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        settingsPopoverRef.current &&
        !settingsPopoverRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [settingsOpen]);

  // Revoke only this workspace's local object URLs on unmount; SessionProvider owns History URLs
  useEffect(() => {
    return () => {
      for (const job of jobsRef.current) revokeJobUrls(job);
    };
  }, []);

  const processSingleJob = useCallback(
    async (jobId: string) => {
      const target = jobsRef.current.find((j) => j.id === jobId);
      if (!target) return;

      const { model: activeModel } = settingsRef.current;

      updateJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: "processing",
                progress: 4,
                progressLabel: "Preparing",
                error: undefined,
              }
            : j
        )
      );

      try {
        const { blob: cutoutBlob, durationMs } = await runSegmentation(
          target.file,
          {
            model: activeModel,
            onProgress: (percent, stage) => {
              updateJobs((prev) =>
                prev.map((j) =>
                  j.id === jobId
                    ? { ...j, progress: percent, progressLabel: stage }
                    : j
                )
              );
            },
          }
        );

        const { background: latestBg, outputFormat: latestFormat } =
          settingsRef.current;

        const resultBlob = await renderCompositeBlob(
          cutoutBlob,
          latestBg,
          latestFormat
        );
        const resultUrl = URL.createObjectURL(resultBlob);
        const actualFormat = resolveBlobFormat(resultBlob, latestFormat);

        updateJobs((prev) =>
          prev.map((j) => {
            if (j.id !== jobId) return j;
            if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
            return {
              ...j,
              cutoutBlob,
              resultBlob,
              resultUrl,
              status: "done",
              progress: 100,
              progressLabel: "Ready",
              durationMs,
            };
          })
        );

        // Store raw blobs in shared SessionProvider (survives route transitions, clears on refresh)
        addHistoryItem({
          toolId: "remove-background",
          toolLabel: "Remove BG",
          name: target.name,
          sizeBytes: target.sizeBytes,
          width: target.width,
          height: target.height,
          originalBlob: target.file,
          outputBlob: resultBlob,
          outputFormat: actualFormat,
          filenameSuffix: "_no_bg",
          durationMs,
          metaLabel: latestBg.mode === "transparent" ? "Transparent" : latestBg.color.toUpperCase(),
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not process this image.";
        updateJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "error",
                  progress: 0,
                  progressLabel: undefined,
                  error: message,
                }
              : j
          )
        );
      }
    },
    [addHistoryItem, updateJobs]
  );

  const ensureQueueRunning = useCallback(async () => {
    if (queueRunningRef.current) return;
    queueRunningRef.current = true;
    abortRequestedRef.current = false;
    setIsProcessing(true);

    try {
      while (!abortRequestedRef.current) {
        const nextJob = jobsRef.current.find((j) => j.status === "queued");
        if (!nextJob) break;
        await processSingleJob(nextJob.id);
      }
    } finally {
      queueRunningRef.current = false;
      abortRequestedRef.current = false;
      setIsProcessing(false);
    }
  }, [processSingleJob]);

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      const valid = incoming.filter(isSupportedImageFile);
      const rejectedCount = incoming.length - valid.length;

      if (rejectedCount > 0) {
        setNotice(
          `Skipped ${rejectedCount} unsupported file(s). Please use JPG, PNG, or WebP.`
        );
      } else {
        setNotice(null);
      }

      if (valid.length === 0) return;

      const preparedJobs = await Promise.all(
        valid.map(async (file): Promise<ImageJob | null> => {
          try {
            const { processingFile, width, height } =
              await prepareImageForProcessing(file);
            return {
              id: crypto.randomUUID(),
              file: processingFile,
              name: file.name || `image-${Date.now()}.png`,
              sizeBytes: file.size,
              width,
              height,
              originalUrl: URL.createObjectURL(processingFile),
              status: "queued",
              progress: 0,
            };
          } catch {
            return null;
          }
        })
      );

      const newJobs = preparedJobs.filter(
        (job): job is ImageJob => job !== null
      );
      if (newJobs.length === 0) {
        setNotice("Could not decode the selected image(s).");
        return;
      }

      if (newJobs.length < valid.length) {
        setNotice(
          `Skipped ${valid.length - newJobs.length} unreadable image(s).`
        );
      }

      updateJobs((prev) => [...prev, ...newJobs]);
      void ensureQueueRunning();
    },
    [ensureQueueRunning, updateJobs]
  );

  // Receive raw File payloads piped from another tool via "Send To..."
  const handoffConsumedRef = useRef(false);
  useEffect(() => {
    if (handoffConsumedRef.current) return;
    handoffConsumedRef.current = true;
    const files = consumeHandoff("remove-background");
    if (files.length > 0) {
      const timer = setTimeout(() => {
        void addFiles(files);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [addFiles, consumeHandoff]);

  // Support Ctrl+V / Cmd+V clipboard paste anywhere
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.files;
      if (items && items.length > 0) {
        void addFiles(items);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [addFiles]);

  // Race-safe, non-blocking re-composition across active cutouts without re-running inference
  const recomputeOutputs = useCallback(
    async (nextBg: BackgroundSettings, nextFormat: OutputFormat) => {
      const version = ++recomputeVersionRef.current;
      const doneList = jobsRef.current.filter(
        (j) => j.status === "done" && j.cutoutBlob
      );
      if (doneList.length === 0) return;

      setIsConvertingFormat(true);
      try {
        for (let i = 0; i < doneList.length; i += 1) {
          if (version !== recomputeVersionRef.current) return;
          const item = doneList[i];
          if (!item.cutoutBlob) continue;

          try {
            const resultBlob = await renderCompositeBlob(
              item.cutoutBlob,
              nextBg,
              nextFormat
            );
            if (version !== recomputeVersionRef.current) return;
            const resultUrl = URL.createObjectURL(resultBlob);
            updateJobs((prev) =>
              prev.map((job) => {
                if (job.id !== item.id) return job;
                if (job.resultUrl) URL.revokeObjectURL(job.resultUrl);
                return { ...job, resultBlob, resultUrl };
              })
            );
          } catch {
            // Keep existing composite if encoding fails
          }

          if (i < doneList.length - 1) {
            await yieldToMainThread();
          }
        }
      } finally {
        if (version === recomputeVersionRef.current) {
          setIsConvertingFormat(false);
        }
      }
    },
    [updateJobs]
  );

  const handleBackgroundChange = (nextBg: BackgroundSettings) => {
    autoFilledForJpgRef.current = false;
    setBackground(nextBg);
    const nextFormat =
      nextBg.mode === "transparent" && outputFormat === "image/jpeg"
        ? "image/png"
        : outputFormat;
    if (nextFormat !== outputFormat) {
      setOutputFormat(nextFormat);
    }
    settingsRef.current = {
      ...settingsRef.current,
      background: nextBg,
      outputFormat: nextFormat,
    };
    void recomputeOutputs(nextBg, nextFormat);
  };

  const handleFormatChange = (nextFormat: OutputFormat) => {
    let nextBg = background;

    if (nextFormat === "image/jpeg") {
      if (background.mode === "transparent") {
        autoFilledForJpgRef.current = true;
        nextBg = { mode: "color", color: background.color || "#ffffff" };
        setBackground(nextBg);
      }
    } else if (autoFilledForJpgRef.current) {
      // Restore transparent no-bg automatically when leaving JPG for PNG/WebP
      autoFilledForJpgRef.current = false;
      nextBg = { mode: "transparent", color: background.color };
      setBackground(nextBg);
    }

    setOutputFormat(nextFormat);
    settingsRef.current = {
      ...settingsRef.current,
      background: nextBg,
      outputFormat: nextFormat,
    };
    void recomputeOutputs(nextBg, nextFormat);
  };

  const handlePrecisionChange = (nextModel: ModelQuality) => {
    userSelectedModelRef.current = true;
    setModel(nextModel);
    settingsRef.current = { ...settingsRef.current, model: nextModel };
    setSettingsOpen(false);
    void preloadSegmentationModel(nextModel);
  };

  const handleReprocessAll = () => {
    if (isProcessing || jobsRef.current.length === 0) return;
    updateJobs((prev) =>
      prev.map((j) => ({
        ...j,
        status: "queued",
        progress: 0,
        error: undefined,
      }))
    );
    void ensureQueueRunning();
  };

  const handleRetrySingle = (jobId: string) => {
    updateJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, status: "queued", progress: 0, error: undefined }
          : j
      )
    );
    void ensureQueueRunning();
  };

  const handleRemoveJob = (jobId: string) => {
    updateJobs((prev) => {
      const target = prev.find((j) => j.id === jobId);
      if (target) revokeJobUrls(target);
      return prev.filter((j) => j.id !== jobId);
    });
    if (inspectedJobId === jobId) setInspectedJobId(null);
  };

  const handleClearWorkspace = () => {
    if (isProcessing) return;
    for (const job of jobsRef.current) revokeJobUrls(job);
    updateJobs(() => []);
    setInspectedJobId(null);
    setNotice(null);
    setFilterTab("all");
  };

  const handleDownloadSingle = (job: ImageJob) => {
    const blob = job.resultBlob ?? job.cutoutBlob;
    if (!blob) return;
    const actualFormat = resolveBlobFormat(blob, outputFormat);
    triggerBlobDownload(blob, buildOutputFilename(job.name, actualFormat));
  };

  const handleDownloadZip = async () => {
    const doneJobs = jobs.filter((j) => j.status === "done");
    if (doneJobs.length === 0 || isZipping || isConvertingFormat) return;
    setIsZipping(true);
    try {
      const zipBlob = await createResultsZip(doneJobs, outputFormat);
      triggerBlobDownload(zipBlob, "clearcut_batch.zip");
    } finally {
      setIsZipping(false);
    }
  };

  const handleSendOne = (job: ImageJob, targetToolId: ToolId) => {
    const blob = job.resultBlob ?? job.cutoutBlob;
    if (!blob) return;
    const actualFormat = resolveBlobFormat(blob, outputFormat);
    const filename = buildOutputFilename(job.name, actualFormat);
    setSendMenuJobId(null);
    sendToTool(targetToolId, [blobToFile(blob, filename)]);
  };

  const handleSendAll = (targetToolId: ToolId) => {
    const doneJobs = jobs.filter(
      (j) => j.status === "done" && (j.resultBlob ?? j.cutoutBlob)
    );
    if (doneJobs.length === 0) return;
    const files = doneJobs.map((job) => {
      const blob = (job.resultBlob ?? job.cutoutBlob)!;
      const actualFormat = resolveBlobFormat(blob, outputFormat);
      return blobToFile(blob, buildOutputFilename(job.name, actualFormat));
    });
    setBulkSendOpen(false);
    sendToTool(targetToolId, files);
  };

  const stats = useMemo(() => {
    let done = 0;
    let queued = 0;
    let processing = 0;
    let error = 0;

    for (const job of jobs) {
      if (job.status === "done") done += 1;
      else if (job.status === "queued") queued += 1;
      else if (job.status === "processing") processing += 1;
      else if (job.status === "error") error += 1;
    }

    const progressPct =
      jobs.length > 0 ? Math.round((done / jobs.length) * 100) : 0;

    return {
      total: jobs.length,
      done,
      queued,
      processing,
      error,
      progressPct,
    };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    if (filterTab === "all") return jobs;
    return jobs.filter((j) => j.status === filterTab);
  }, [jobs, filterTab]);

  const inspectedJob = useMemo(
    () => jobs.find((j) => j.id === inspectedJobId) ?? null,
    [jobs, inspectedJobId]
  );

  const sendTargets = useMemo(() => getSendToTargets("remove-background"), []);

  const activePrecisionLabel =
    PRECISION_OPTIONS.find((opt) => opt.id === model)?.label ?? "Balanced";

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) {
          void addFiles(e.dataTransfer.files);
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
            void addFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <SiteHeader
        subtitle="Remove background"
        badge="AI"
        badgeAriaLabel="AI-powered tool"
        showPrivacyBadge={jobs.length === 0}
        desktopActions={
          jobs.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800 sm:inline-flex"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Images
              </button>

              <button
                type="button"
                onClick={handleClearWorkspace}
                disabled={isProcessing}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>

              <div className="relative hidden sm:block">
                <button
                  type="button"
                  disabled={stats.done === 0 || isConvertingFormat}
                  onClick={() => setBulkSendOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5 text-emerald-400" />
                  Send To
                </button>

                {bulkSendOpen && (
                  <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl">
                    <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      Pipe {stats.done} cutout(s) to
                    </p>
                    {sendTargets.map((target) => (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() => handleSendAll(target.id)}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-900 hover:text-emerald-300"
                      >
                        <span>{target.shortName}</span>
                        <ArrowRight className="h-3 w-3 text-zinc-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={stats.done === 0 || isZipping || isConvertingFormat}
                className="hidden items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 sm:inline-flex"
              >
                {isZipping || isConvertingFormat ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileArchive className="h-4 w-4" />
                )}
                Download All
                {stats.done > 0 && (
                  <span className="rounded-md bg-zinc-950/20 px-1.5 py-0.5 text-[11px] font-bold">
                    {stats.done}
                  </span>
                )}
              </button>
            </>
          ) : undefined
        }
      />

      <main className="cc-container py-6 sm:py-8">
        {notice && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {notice}
          </div>
        )}

        {jobs.length === 0 ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-10">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Enter. <span className="text-emerald-400">Cut.</span> Leave.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Drop one photo or an entire batch. Cutouts happen automatically in
              your browser—no uploads, no waiting.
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
              className={`mt-8 flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 transition sm:py-16 ${
                isDragging
                  ? "border-emerald-400 bg-emerald-500/10 shadow-[0_0_50px_rgba(16,185,129,0.15)]"
                  : "border-zinc-800 bg-zinc-900/35 hover:border-zinc-600 hover:bg-zinc-900/60"
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <UploadCloud className="h-7 w-7" />
              </div>

              <span className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm transition hover:bg-zinc-200">
                <ImagePlus className="h-4 w-4" />
                Upload Images
              </span>

              <p className="mt-4 text-xs text-zinc-400">
                Drag &amp; drop JPG, PNG, or WebP files here — or press{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>{" "}
                to paste
              </p>
            </div>

            <div className="mt-8 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
                <UploadCloud className="mb-2 h-4 w-4 text-emerald-400" />
                <p className="text-xs font-semibold text-zinc-100">1. Enter</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Drop, browse, or paste one photo or a full batch in seconds.
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
                <Sparkles className="mb-2 h-4 w-4 text-emerald-400" />
                <p className="text-xs font-semibold text-zinc-100">2. Cut</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Automatic AI cutouts with instant transparent or solid
                  backdrops.
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
                <Download className="mb-2 h-4 w-4 text-emerald-400" />
                <p className="text-xs font-semibold text-zinc-100">3. Leave</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Save individual cutouts, pipe to Resize/Compress, or export
                  one ZIP.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-4 sm:gap-5">
            {/* Mobile-only Symmetrical Action Row */}
            <div className="grid grid-cols-3 gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={handleClearWorkspace}
                disabled={isProcessing}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 text-xs font-medium text-zinc-400 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={stats.done === 0 || isZipping || isConvertingFormat}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
              >
                {isZipping || isConvertingFormat ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileArchive className="h-3.5 w-3.5" />
                )}
                ZIP{stats.done > 0 ? ` (${stats.done})` : ""}
              </button>
            </div>

            {/* Backdrop, Format, Quality & Filter Controls */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 sm:p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-zinc-400">
                      Background
                    </span>
                    <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
                      <button
                        type="button"
                        disabled={outputFormat === "image/jpeg"}
                        title={
                          outputFormat === "image/jpeg"
                            ? "Transparency requires PNG or WebP"
                            : "Transparent background"
                        }
                        aria-label="Transparent background"
                        onClick={() =>
                          handleBackgroundChange({
                            mode: "transparent",
                            color: background.color,
                          })
                        }
                        className={`checkerboard h-6 w-6 rounded-lg border transition ${
                          background.mode === "transparent"
                            ? "border-emerald-400 ring-2 ring-emerald-400/30"
                            : "border-zinc-700 opacity-75 hover:opacity-100"
                        } disabled:cursor-not-allowed disabled:opacity-30`}
                      />

                      {COLOR_PRESETS.map((preset) => {
                        const selected =
                          background.mode === "color" &&
                          background.color.toLowerCase() === preset.hex;
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            title={preset.label}
                            aria-label={`${preset.label} background`}
                            onClick={() =>
                              handleBackgroundChange({
                                mode: "color",
                                color: preset.hex,
                              })
                            }
                            style={{ backgroundColor: preset.hex }}
                            className={`h-6 w-6 rounded-lg border transition ${
                              selected
                                ? "border-emerald-400 ring-2 ring-emerald-400/30"
                                : "border-zinc-700 hover:scale-105"
                            }`}
                          />
                        );
                      })}

                      <label
                        title="Pick custom color"
                        className="flex h-6 cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 text-[11px] text-zinc-300 hover:border-zinc-500"
                      >
                        <input
                          type="color"
                          value={background.color}
                          onChange={(e) =>
                            handleBackgroundChange({
                              mode: "color",
                              color: e.target.value,
                            })
                          }
                          className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="hidden font-mono uppercase sm:inline">
                          Custom
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-zinc-400">
                      Format
                    </span>
                    <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                      {(
                        [
                          { id: "image/png", label: "PNG" },
                          { id: "image/webp", label: "WebP" },
                          { id: "image/jpeg", label: "JPG" },
                        ] as const
                      ).map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => handleFormatChange(fmt.id)}
                          className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                            outputFormat === fmt.id
                              ? "bg-zinc-800 text-emerald-300 shadow-sm"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                    {isConvertingFormat && (
                      <Loader2
                        aria-label="Updating output format"
                        className="h-3.5 w-3.5 animate-spin text-emerald-400"
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative" ref={settingsPopoverRef}>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
                      Quality: {activePrecisionLabel}
                    </button>

                    {settingsOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs sm:hidden"
                          onClick={() => setSettingsOpen(false)}
                        />
                        <div className="fixed inset-x-3 bottom-3 z-50 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl sm:absolute sm:inset-auto sm:top-full sm:right-0 sm:z-20 sm:mt-2 sm:w-64 sm:p-2">
                          <div className="flex items-center justify-between px-2 py-1">
                            <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                              Cutout Precision
                            </p>
                            <button
                              type="button"
                              onClick={() => setSettingsOpen(false)}
                              aria-label="Close precision menu"
                              className="rounded-md p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 sm:hidden"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="mt-1 flex flex-col gap-1">
                            {PRECISION_OPTIONS.map((opt) => {
                              const selected = model === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handlePrecisionChange(opt.id)}
                                  className={`flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                                    selected
                                      ? "bg-emerald-500/10 text-emerald-300"
                                      : "text-zinc-200 hover:bg-zinc-900"
                                  }`}
                                >
                                  <div>
                                    <p className="text-xs font-semibold">
                                      {opt.label}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-zinc-400">
                                      {opt.hint}
                                    </p>
                                  </div>
                                  {selected && (
                                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {stats.done > 0 && !isProcessing && (
                            <button
                              type="button"
                              onClick={() => {
                                setSettingsOpen(false);
                                handleReprocessAll();
                              }}
                              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 sm:py-1.5"
                            >
                              <RotateCw className="h-3 w-3" />
                              Re-apply to All Images
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                    {(
                      [
                        { id: "all", label: `All (${stats.total})` },
                        { id: "done", label: `Ready (${stats.done})` },
                        ...(stats.queued > 0
                          ? [{ id: "queued", label: `Queued (${stats.queued})` }]
                          : []),
                        ...(stats.error > 0
                          ? [{ id: "error", label: `Failed (${stats.error})` }]
                          : []),
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterTab(tab.id as FilterTab)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 font-medium transition ${
                          filterTab === tab.id
                            ? "bg-zinc-800 text-white"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {isProcessing ? (
                    <button
                      type="button"
                      onClick={() => {
                        abortRequestedRef.current = true;
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Stop
                    </button>
                  ) : (
                    stats.queued > 0 && (
                      <button
                        type="button"
                        onClick={() => void ensureQueueRunning()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                      >
                        Resume ({stats.queued})
                      </button>
                    )
                  )}
                </div>
              </div>

              {(isProcessing || stats.done < stats.total) && (
                <div className="flex items-center gap-3 pt-1">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                      style={{ width: `${stats.progressPct}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                    {stats.done}/{stats.total} ready
                  </span>
                </div>
              )}
            </div>

            {isDragging && (
              <div className="rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-500/10 py-6 text-center text-sm font-medium text-emerald-300">
                Drop images anywhere to add them to the queue
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredJobs.map((job) => {
                const previewUrl = job.resultUrl ?? job.originalUrl;
                const showCheckerboard =
                  job.status === "done" && background.mode === "transparent";
                const solidBgStyle =
                  job.status === "done" && background.mode === "color"
                    ? { backgroundColor: background.color }
                    : undefined;

                return (
                  <article
                    key={job.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40 transition hover:border-zinc-700"
                  >
                    <div
                      style={solidBgStyle}
                      onClick={() => {
                        if (job.status === "done") setInspectedJobId(job.id);
                      }}
                      className={`relative aspect-[4/3] w-full overflow-hidden bg-zinc-950 ${
                        showCheckerboard ? "checkerboard" : ""
                      } ${job.status === "done" ? "cursor-zoom-in" : ""}`}
                    >
                      <img
                        src={previewUrl}
                        alt={job.name}
                        className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.02]"
                      />

                      <div className="absolute top-2.5 left-2.5">
                        {job.status === "done" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[11px] font-semibold text-zinc-950 shadow-sm">
                            <CheckCircle2 className="h-3 w-3" />
                            {job.durationMs !== undefined
                              ? formatDuration(job.durationMs)
                              : "Ready"}
                          </span>
                        )}
                        {job.status === "queued" && (
                          <span className="inline-flex items-center rounded-full border border-zinc-700 bg-zinc-900/90 px-2 py-0.5 text-[11px] font-medium text-zinc-300 backdrop-blur-sm">
                            Queued
                          </span>
                        )}
                        {job.status === "error" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2 py-0.5 text-[11px] font-semibold text-white">
                            <XCircle className="h-3 w-3" />
                            Failed
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={job.status === "processing"}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveJob(job.id);
                        }}
                        aria-label={`Remove ${job.name}`}
                        className="absolute top-2.5 right-2.5 rounded-lg border border-zinc-700/70 bg-zinc-950/80 p-1.5 text-zinc-400 opacity-100 backdrop-blur-sm transition sm:opacity-0 sm:group-hover:opacity-100 hover:border-rose-500/50 hover:text-rose-400 disabled:pointer-events-none"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      {job.status === "processing" && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/75 px-4 text-center backdrop-blur-xs">
                          <Loader2 className="mb-2 h-6 w-6 animate-spin text-emerald-400" />
                          <p className="text-xs font-semibold text-white">
                            {job.progressLabel ?? "Processing"}
                          </p>
                          <div className="mt-2 h-1.5 w-32 overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className="h-full bg-emerald-400 transition-all duration-200"
                              style={{ width: `${job.progress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                      <div className="min-w-0">
                        <p
                          title={job.name}
                          className="truncate text-xs font-semibold text-zinc-100"
                        >
                          {job.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                          {job.width && job.height
                            ? `${job.width}×${job.height} • `
                            : ""}
                          {formatBytes(job.sizeBytes)}
                          {job.resultBlob
                            ? ` → ${formatBytes(job.resultBlob.size)}`
                            : ""}
                        </p>
                        {job.error && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-rose-400">
                            {job.error}
                          </p>
                        )}
                      </div>

                      {job.status === "done" ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedJobId(job.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            Compare
                          </button>

                          <button
                            type="button"
                            disabled={isConvertingFormat}
                            onClick={() => setSendMenuJobId(job.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" />
                            Send
                          </button>

                          <button
                            type="button"
                            disabled={isConvertingFormat}
                            onClick={() => handleDownloadSingle(job)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            <Download className="h-3 w-3" />
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            isProcessing || job.status === "processing"
                          }
                          onClick={() => handleRetrySingle(job.id)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          {job.status === "error" ? "Retry" : "Waiting..."}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Mobile-safe "Send To..." Modal */}
      {sendMenuJobId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Send cutout to another tool"
          onClick={() => setSendMenuJobId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send cutout to another tool
              </p>
              <button
                type="button"
                onClick={() => setSendMenuJobId(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {sendTargets.map((target) => {
                const job = jobs.find((j) => j.id === sendMenuJobId);
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => job && handleSendOne(job, target.id)}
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
                );
              })}
            </div>
          </div>
        </div>
      )}

      <CompareSlider
        item={
          inspectedJob
            ? {
                id: inspectedJob.id,
                name: inspectedJob.name,
                width: inspectedJob.width,
                height: inspectedJob.height,
                originalUrl: inspectedJob.originalUrl,
                resultUrl: inspectedJob.resultUrl,
                sizeBytes: inspectedJob.sizeBytes,
                outputSizeBytes: inspectedJob.resultBlob?.size,
                durationMs: inspectedJob.durationMs,
              }
            : null
        }
        background={background}
        format={outputFormat}
        filenameSuffix="_no_bg"
        afterLabel="Cutout"
        onClose={() => setInspectedJobId(null)}
        onDownload={(id) => {
          const found = jobs.find((j) => j.id === id);
          if (found) handleDownloadSingle(found);
        }}
      />
    </div>
  );
}
