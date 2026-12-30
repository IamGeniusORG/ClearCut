"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileArchive,
  ImagePlus,
  Loader2,
  Plus,
  RotateCw,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { CompareSlider } from "@/components/CompareSlider";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets } from "@/lib/tools-registry";
import {
  blobToFile,
  formatBytes,
  getImageDimensions,
  isSupportedImageOrSvgFile,
  isSvgFile,
  parseSvgDimensions,
  resolveToolOutputMime,
  triggerBlobDownload,
  yieldToMainThread,
} from "@/lib/media-utils";
import { buildOutputFilename, createToolZip } from "@/lib/zip-export";
import type {
  ToolDefinition,
  ToolId,
  ToolJob,
  ToolOutputMime,
} from "@/types/studio";

export interface BatchProcessResult {
  blob: Blob;
  width: number;
  height: number;
  format: ToolOutputMime;
  metaLabel: string;
  skipped?: boolean;
  durationMs: number;
}

interface BatchShellProps<TSettings> {
  tool: ToolDefinition;
  settings: TSettings;
  settingsVersion: number;
  headline: string;
  subheadline: string;
  afterLabel?: string;
  enableCompare?: boolean;
  summaryBanner?: (jobs: ToolJob<TSettings>[]) => ReactNode;
  emptyTopSlot?: ReactNode;
  controls: ReactNode;
  processFile: (
    file: File,
    settings: TSettings,
    job: ToolJob<TSettings>
  ) => Promise<BatchProcessResult>;
  zipFilename: string;
  reprocessDebounceMs?: number;
}

type FilterTab = "all" | "done" | "queued" | "error";

function revokeLocalJobUrls(job: ToolJob<unknown>) {
  URL.revokeObjectURL(job.originalUrl);
  if (job.outputUrl) URL.revokeObjectURL(job.outputUrl);
}

export function BatchShell<TSettings>({
  tool,
  settings,
  settingsVersion,
  headline,
  subheadline,
  afterLabel,
  enableCompare = true,
  summaryBanner,
  emptyTopSlot,
  controls,
  processFile,
  zipFilename,
  reprocessDebounceMs = 200,
}: BatchShellProps<TSettings>) {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [jobs, setJobs] = useState<ToolJob<TSettings>[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [sendMenuJobId, setSendMenuJobId] = useState<string | null>(null);
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const jobsRef = useRef<ToolJob<TSettings>[]>([]);
  const settingsRef = useRef<TSettings>(settings);
  const abortRef = useRef(false);
  const queueRunningRef = useRef(false);
  const runVersionRef = useRef(0);
  const lastSettingsVersionRef = useRef(settingsVersion);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const updateJobs = useCallback(
    (updater: (prev: ToolJob<TSettings>[]) => ToolJob<TSettings>[]) => {
      const next = updater(jobsRef.current);
      jobsRef.current = next;
      setJobs(next);
    },
    []
  );

  // Only revoke this route's local working URLs on unmount; SessionProvider owns History URLs
  useEffect(() => {
    return () => {
      for (const job of jobsRef.current) {
        revokeLocalJobUrls(job);
      }
    };
  }, []);

  const processSingleJob = useCallback(
    async (jobId: string, runVersion: number, saveToHistory: boolean) => {
      const target = jobsRef.current.find((j) => j.id === jobId);
      if (!target) return;

      updateJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: "processing",
                progress: 25,
                progressLabel: "Processing",
                error: undefined,
              }
            : j
        )
      );

      try {
        const res = await processFile(target.file, settingsRef.current, target);
        if (runVersion !== runVersionRef.current) return;

        const outputUrl = URL.createObjectURL(res.blob);
        updateJobs((prev) =>
          prev.map((j) => {
            if (j.id !== jobId) return j;
            if (j.outputUrl) URL.revokeObjectURL(j.outputUrl);
            return {
              ...j,
              outputBlob: res.blob,
              outputUrl,
              outputFormat: res.format,
              width: res.width,
              height: res.height,
              status: "done",
              progress: 100,
              progressLabel: "Ready",
              durationMs: res.durationMs,
              metaLabel: res.metaLabel,
              skippedReason: res.skipped ? res.metaLabel : undefined,
            };
          })
        );

        if (saveToHistory && !res.skipped) {
          addHistoryItem({
            toolId: tool.id,
            toolLabel: tool.shortName,
            name: target.name,
            sizeBytes: target.sizeBytes,
            width: res.width,
            height: res.height,
            originalBlob: target.file,
            outputBlob: res.blob,
            outputFormat: res.format,
            filenameSuffix: tool.filenameSuffix,
            durationMs: res.durationMs,
            metaLabel: res.metaLabel,
          });
        }
      } catch (err) {
        if (runVersion !== runVersionRef.current) return;
        const message =
          err instanceof Error ? err.message : "Failed to process image.";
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
    [addHistoryItem, processFile, tool.filenameSuffix, tool.id, tool.shortName, updateJobs]
  );

  const ensureQueueRunning = useCallback(
    async (saveToHistory = true) => {
      if (queueRunningRef.current) return;
      queueRunningRef.current = true;
      abortRef.current = false;
      const version = runVersionRef.current;
      setIsProcessing(true);

      try {
        while (!abortRef.current && version === runVersionRef.current) {
          const next = jobsRef.current.find((j) => j.status === "queued");
          if (!next) break;
          await processSingleJob(next.id, version, saveToHistory);
          await yieldToMainThread();
        }
      } finally {
        if (version === runVersionRef.current) {
          queueRunningRef.current = false;
          abortRef.current = false;
          setIsProcessing(false);
        }
      }
    },
    [processSingleJob]
  );

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      const valid = incoming.filter((f) =>
        isSupportedImageOrSvgFile(f, tool.supportsSvg)
      );
      const rejected = incoming.length - valid.length;

      if (rejected > 0) {
        setNotice(
          `Skipped ${rejected} unsupported file(s). Supported: ${tool.acceptedLabel}.`
        );
      } else {
        setNotice(null);
      }
      if (valid.length === 0) return;

      const newJobs: ToolJob<TSettings>[] = [];
      for (const file of valid) {
        let width: number | undefined;
        let height: number | undefined;
        try {
          if (isSvgFile(file)) {
            const text = await file.text();
            const dims = parseSvgDimensions(text);
            width = dims.width;
            height = dims.height;
          } else {
            const dims = await getImageDimensions(file);
            width = dims.width;
            height = dims.height;
          }
        } catch {
          // Non-fatal
        }

        newJobs.push({
          id: crypto.randomUUID(),
          file,
          name: file.name || `image-${Date.now()}.png`,
          sizeBytes: file.size,
          width,
          height,
          originalUrl: URL.createObjectURL(file),
          status: "queued",
          progress: 0,
        });
      }

      updateJobs((prev) => [...prev, ...newJobs]);
      void ensureQueueRunning(true);
    },
    [ensureQueueRunning, tool.acceptedLabel, tool.supportsSvg, updateJobs]
  );

  // Receive raw File payloads piped from another tool via "Send To..."
  const handoffConsumedRef = useRef(false);
  useEffect(() => {
    if (handoffConsumedRef.current) return;
    handoffConsumedRef.current = true;
    const files = consumeHandoff(tool.id);
    if (files.length > 0) {
      const timer = setTimeout(() => {
        void addFiles(files);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [addFiles, consumeHandoff, tool.id]);

  // Global clipboard paste (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        void addFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  // Automatically re-run completed jobs when settings change (debounced & race-safe)
  useEffect(() => {
    if (settingsVersion === lastSettingsVersionRef.current) return;
    lastSettingsVersionRef.current = settingsVersion;
    if (jobsRef.current.length === 0) return;

    const timer = setTimeout(() => {
      runVersionRef.current += 1;
      queueRunningRef.current = false;
      updateJobs((prev) =>
        prev.map((j) =>
          j.status === "done" || j.status === "processing"
            ? { ...j, status: "queued", progress: 0, error: undefined }
            : j
        )
      );
      void ensureQueueRunning(false);
    }, reprocessDebounceMs);

    return () => clearTimeout(timer);
  }, [ensureQueueRunning, reprocessDebounceMs, settingsVersion, updateJobs]);

  const handleRemoveJob = (jobId: string) => {
    updateJobs((prev) => {
      const found = prev.find((j) => j.id === jobId);
      if (found) revokeLocalJobUrls(found);
      return prev.filter((j) => j.id !== jobId);
    });
    if (inspectedId === jobId) setInspectedId(null);
  };

  const handleClearAll = () => {
    abortRef.current = true;
    runVersionRef.current += 1;
    queueRunningRef.current = false;
    setIsProcessing(false);
    for (const job of jobsRef.current) revokeLocalJobUrls(job);
    updateJobs(() => []);
    setInspectedId(null);
    setNotice(null);
    setFilterTab("all");
  };

  const handleRetryOne = (jobId: string) => {
    updateJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, status: "queued", progress: 0, error: undefined }
          : j
      )
    );
    void ensureQueueRunning(true);
  };

  const handleDownloadSingle = (job: ToolJob<TSettings>) => {
    if (!job.outputBlob) return;
    const fmt = resolveToolOutputMime(
      job.outputBlob,
      job.outputFormat ?? "image/png"
    );
    const filename = buildOutputFilename(
      job.name,
      fmt,
      undefined,
      tool.filenameSuffix
    );
    triggerBlobDownload(job.outputBlob, filename);
  };

  const handleDownloadZip = async () => {
    const doneJobs = jobs.filter((j) => j.status === "done" && j.outputBlob);
    if (doneJobs.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const zipBlob = await createToolZip(
        doneJobs.map((j) => ({
          name: j.name,
          blob: j.outputBlob!,
          format: j.outputFormat,
          suffix: tool.filenameSuffix,
        })),
        tool.filenameSuffix
      );
      triggerBlobDownload(zipBlob, zipFilename);
    } finally {
      setIsZipping(false);
    }
  };

  const handleSendOne = (job: ToolJob<TSettings>, targetToolId: ToolId) => {
    if (!job.outputBlob) return;
    const fmt = resolveToolOutputMime(
      job.outputBlob,
      job.outputFormat ?? "image/png"
    );
    const filename = buildOutputFilename(
      job.name,
      fmt,
      undefined,
      tool.filenameSuffix
    );
    setSendMenuJobId(null);
    sendToTool(targetToolId, [blobToFile(job.outputBlob, filename)]);
  };

  const handleSendAll = (targetToolId: ToolId) => {
    const doneJobs = jobs.filter((j) => j.status === "done" && j.outputBlob);
    if (doneJobs.length === 0) return;
    const files = doneJobs.map((job) => {
      const fmt = resolveToolOutputMime(
        job.outputBlob!,
        job.outputFormat ?? "image/png"
      );
      const filename = buildOutputFilename(
        job.name,
        fmt,
        undefined,
        tool.filenameSuffix
      );
      return blobToFile(job.outputBlob!, filename);
    });
    setBulkSendOpen(false);
    sendToTool(targetToolId, files);
  };

  const stats = useMemo(() => {
    let done = 0;
    let queued = 0;
    let error = 0;
    for (const j of jobs) {
      if (j.status === "done") done += 1;
      else if (j.status === "queued") queued += 1;
      else if (j.status === "error") error += 1;
    }
    const progressPct =
      jobs.length > 0 ? Math.round((done / jobs.length) * 100) : 0;
    return { total: jobs.length, done, queued, error, progressPct };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    if (filterTab === "all") return jobs;
    return jobs.filter((j) => j.status === filterTab);
  }, [jobs, filterTab]);

  const inspectedJob = useMemo(
    () => jobs.find((j) => j.id === inspectedId) ?? null,
    [jobs, inspectedId]
  );

  const sendTargets = useMemo(() => getSendToTargets(tool.id), [tool.id]);

  const acceptAttr = useMemo(() => {
    const tokens = new Set<string>(["image/*"]);
    if (tool.supportsSvg) tokens.add(".svg");
    if (tool.acceptedMimeTypes.includes("image/heic")) {
      tokens.add(".heic");
      tokens.add(".heif");
    }
    if (tool.acceptedMimeTypes.includes("image/tiff")) {
      tokens.add(".tif");
      tokens.add(".tiff");
    }
    if (tool.acceptedMimeTypes.includes("image/vnd.adobe.photoshop")) {
      tokens.add(".psd");
      tokens.add("image/vnd.adobe.photoshop");
    }
    return Array.from(tokens).join(",");
  }, [tool.acceptedMimeTypes, tool.supportsSvg]);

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
        if (e.dataTransfer.files.length > 0) {
          void addFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptAttr}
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
        subtitle={tool.name}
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
                onClick={handleClearAll}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 sm:inline-flex"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>

              <div className="relative hidden sm:block">
                <button
                  type="button"
                  disabled={stats.done === 0}
                  onClick={() => setBulkSendOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5 text-emerald-400" />
                  Send To
                </button>

                {bulkSendOpen && (
                  <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl">
                    <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      Pipe {stats.done} output(s) to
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
                disabled={stats.done === 0 || isZipping}
                className="hidden items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 sm:inline-flex"
              >
                {isZipping ? (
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
            {emptyTopSlot && <div className="mb-5">{emptyTopSlot}</div>}
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {headline}
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              {subheadline}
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
                Supports {tool.acceptedLabel} — drag &amp; drop, browse, or{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>
              </p>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-4 sm:gap-5">
            {/* Mobile Action Row */}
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
                onClick={handleClearAll}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 text-xs font-medium text-zinc-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={stats.done === 0 || isZipping}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
              >
                {isZipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileArchive className="h-3.5 w-3.5" />
                )}
                ZIP{stats.done > 0 ? ` (${stats.done})` : ""}
              </button>
            </div>

            {/* Tool-specific Controls Bar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 sm:p-4">
              {controls}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3">
                <div className="flex flex-wrap items-center gap-2">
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

                  {summaryBanner?.(jobs)}
                </div>

                {isProcessing ? (
                  <button
                    type="button"
                    onClick={() => {
                      abortRef.current = true;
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
                      onClick={() => void ensureQueueRunning(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      Resume ({stats.queued})
                    </button>
                  )
                )}
              </div>

              {(isProcessing || stats.done < stats.total) && (
                <div className="flex items-center gap-3">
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

            {/* Results Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredJobs.map((job) => {
                const previewUrl = job.outputUrl ?? job.originalUrl;
                return (
                  <article
                    key={job.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40 transition hover:border-zinc-700"
                  >
                    <div
                      onClick={() => {
                        if (enableCompare && job.status === "done") {
                          setInspectedId(job.id);
                        }
                      }}
                      className={`checkerboard relative aspect-[4/3] w-full overflow-hidden ${
                        enableCompare && job.status === "done"
                          ? "cursor-zoom-in"
                          : ""
                      }`}
                    >
                      <img
                        src={previewUrl}
                        alt={job.name}
                        className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.02]"
                      />

                      <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1">
                        {job.status === "done" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[11px] font-semibold text-zinc-950 shadow-sm">
                            <CheckCircle2 className="h-3 w-3" />
                            {job.metaLabel ?? "Ready"}
                          </span>
                        )}
                        {job.status === "queued" && (
                          <span className="rounded-full border border-zinc-700 bg-zinc-900/90 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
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
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveJob(job.id);
                        }}
                        aria-label={`Remove ${job.name}`}
                        className="absolute top-2.5 right-2.5 rounded-lg border border-zinc-700/70 bg-zinc-950/80 p-1.5 text-zinc-400 opacity-100 backdrop-blur-sm transition sm:opacity-0 sm:group-hover:opacity-100 hover:border-rose-500/50 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      {job.status === "processing" && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/75 px-4 text-center backdrop-blur-xs">
                          <Loader2 className="mb-2 h-6 w-6 animate-spin text-emerald-400" />
                          <p className="text-xs font-semibold text-white">
                            {job.progressLabel ?? "Processing"}
                          </p>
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
                          {job.outputBlob
                            ? ` → ${formatBytes(job.outputBlob.size)}`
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
                          {enableCompare && (
                            <button
                              type="button"
                              onClick={() => setInspectedId(job.id)}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                              Compare
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSendMenuJobId(job.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            <Send className="h-3 w-3" />
                            Send
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadSingle(job)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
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
                          onClick={() => handleRetryOne(job.id)}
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
          aria-label="Send to another tool"
          onClick={() => setSendMenuJobId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send output to another tool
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

      {enableCompare && (
        <CompareSlider
          item={
            inspectedJob
              ? {
                  id: inspectedJob.id,
                  name: inspectedJob.name,
                  width: inspectedJob.width,
                  height: inspectedJob.height,
                  originalUrl: inspectedJob.originalUrl,
                  resultUrl: inspectedJob.outputUrl,
                  sizeBytes: inspectedJob.sizeBytes,
                  outputSizeBytes: inspectedJob.outputBlob?.size,
                  durationMs: inspectedJob.durationMs,
                  metaLabel: inspectedJob.metaLabel,
                }
              : null
          }
          format={inspectedJob?.outputFormat ?? "image/png"}
          filenameSuffix={tool.filenameSuffix}
          afterLabel={afterLabel ?? tool.shortName}
          onClose={() => setInspectedId(null)}
          onDownload={(id) => {
            const target = jobs.find((j) => j.id === id);
            if (target) handleDownloadSingle(target);
          }}
        />
      )}
    </div>
  );
}
