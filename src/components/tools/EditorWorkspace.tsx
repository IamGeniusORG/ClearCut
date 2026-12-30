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
  Circle,
  Download,
  ImagePlus,
  Loader2,
  MoveRight,
  Redo2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Star,
  Trash2,
  Type,
  Undo2,
  UploadCloud,
  X,
} from "lucide-react";
import { CompareSlider } from "@/components/CompareSlider";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_EDITOR_STATE,
  FILTER_PRESETS,
  cloneEditorState,
  computeOutputDimensionsForFrame,
  renderEditorToCanvas,
  type EditorAdjustments,
  type EditorFrameStyle,
  type EditorShapeKind,
  type EditorState,
} from "@/lib/image-ops/editor-render";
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

const EDITOR_TOOL = getToolById("editor");
const MAX_HISTORY_STEPS = 40;

type EditorTab = "adjust" | "frame" | "overlays";

export function EditorWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [activeTab, setActiveTab] = useState<EditorTab>("adjust");

  const [editorState, setEditorState] = useState<EditorState>(() =>
    cloneEditorState(DEFAULT_EDITOR_STATE)
  );
  const [past, setPast] = useState<EditorState[]>([]);
  const [future, setFuture] = useState<EditorState[]>([]);
  const dragSnapshotRef = useRef<EditorState | null>(null);

  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState(0.92);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);

  const [compareUrl, setCompareUrl] = useState<string | null>(null);
  const [compareBlob, setCompareBlob] = useState<Blob | null>(null);
  const [compareFormat, setCompareFormat] = useState<OutputFormat>("image/png");
  const [compareDims, setCompareDims] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const compareUrlRef = useRef<string | null>(null);
  const dragOverlayRef = useRef<{
    type: "text" | "shape";
    id: string;
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
  } | null>(null);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    compareUrlRef.current = compareUrl;
  }, [compareUrl]);

  useEffect(() => {
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (compareUrlRef.current) URL.revokeObjectURL(compareUrlRef.current);
    };
  }, []);

  const pushHistory = useCallback((snapshot: EditorState) => {
    setPast((prev) => [...prev.slice(-(MAX_HISTORY_STEPS - 1)), cloneEditorState(snapshot)]);
    setFuture([]);
  }, []);

  const commitChange = useCallback(
    (updater: (prev: EditorState) => EditorState) => {
      setEditorState((prev) => {
        pushHistory(prev);
        return updater(prev);
      });
    },
    [pushHistory]
  );

  const beginSliderDrag = () => {
    if (!dragSnapshotRef.current) {
      dragSnapshotRef.current = cloneEditorState(editorState);
    }
  };

  const endSliderDrag = () => {
    if (dragSnapshotRef.current) {
      pushHistory(dragSnapshotRef.current);
      dragSnapshotRef.current = null;
    }
  };

  const handleUndo = () => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [cloneEditorState(editorState), ...f.slice(0, MAX_HISTORY_STEPS - 1)]);
      setEditorState(cloneEditorState(previous));
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY_STEPS - 1)), cloneEditorState(editorState)]);
      setEditorState(cloneEditorState(next));
      return prev.slice(1);
    });
  };

  const loadFile = useCallback((file: File) => {
    if (!isSupportedRasterFile(file)) {
      setErrorMsg("Please select a JPG, PNG, or WebP image.");
      return;
    }
    setErrorMsg(null);
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    const url = URL.createObjectURL(file);
    sourceUrlRef.current = url;
    setSourceFile(file);
    setSourceUrl(url);
    setEditorState(cloneEditorState(DEFAULT_EDITOR_STATE));
    setPast([]);
    setFuture([]);
  }, []);

  // Load Image object from sourceUrl
  useEffect(() => {
    if (!sourceUrl) {
      loadedImageRef.current = null;
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => {
      if (!cancelled) setErrorMsg("Could not decode this image.");
    };
    img.src = sourceUrl;
    return () => {
      cancelled = true;
    };
  }, [sourceUrl]);

  // Render preview (capped at 1280px max edge for snappy 60fps sliders; export always uses scale=1 full natural res)
  useEffect(() => {
    const img = loadedImageRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas || natSize.w <= 0 || natSize.h <= 0) return;

    const { outW, outH } = computeOutputDimensionsForFrame(
      natSize.w,
      natSize.h,
      editorState.frame
    );
    const previewScale = Math.min(1, 1280 / Math.max(outW, outH));
    renderEditorToCanvas(
      canvas,
      img,
      natSize.w,
      natSize.h,
      editorState,
      previewScale
    );
  }, [editorState, natSize.h, natSize.w]);

  // Consume "Send To..." handoff
  const handoffDoneRef = useRef(false);
  useEffect(() => {
    if (handoffDoneRef.current) return;
    handoffDoneRef.current = true;
    const files = consumeHandoff("editor");
    if (files.length > 0) {
      const t = setTimeout(() => loadFile(files[0]), 0);
      return () => clearTimeout(t);
    }
  }, [consumeHandoff, loadFile]);

  // Clipboard paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) loadFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadFile]);

  // Close Send modal on Escape
  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    if (editorState.texts.length === 0 && editorState.shapes.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;

    let best: { type: "text" | "shape"; id: string; xPct: number; yPct: number; dist: number } | null = null;
    for (const t of editorState.texts) {
      const d = Math.hypot(t.xPct - px, t.yPct - py);
      if (!best || d < best.dist) best = { type: "text", id: t.id, xPct: t.xPct, yPct: t.yPct, dist: d };
    }
    for (const s of editorState.shapes) {
      const d = Math.hypot(s.xPct - px, s.yPct - py);
      if (!best || d < best.dist) best = { type: "shape", id: s.id, xPct: s.xPct, yPct: s.yPct, dist: d };
    }

    if (!best || best.dist > 25) return;
    dragSnapshotRef.current = cloneEditorState(editorState);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOverlayRef.current = {
      type: best.type,
      id: best.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPct: best.xPct,
      startYPct: best.yPct,
    };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragOverlayRef.current;
    const canvas = previewCanvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPct = Math.max(4, Math.min(96, drag.startXPct + ((e.clientX - drag.startClientX) / rect.width) * 100));
    const yPct = Math.max(4, Math.min(96, drag.startYPct + ((e.clientY - drag.startClientY) / rect.height) * 100));

    setEditorState((prev) =>
      drag.type === "text"
        ? {
            ...prev,
            texts: prev.texts.map((t) => (t.id === drag.id ? { ...t, xPct, yPct } : t)),
          }
        : {
            ...prev,
            shapes: prev.shapes.map((s) => (s.id === drag.id ? { ...s, xPct, yPct } : s)),
          }
    );
  };

  const handleCanvasPointerUp = () => {
    if (dragOverlayRef.current) {
      dragOverlayRef.current = null;
      endSliderDrag();
    }
  };

  const renderFullResolutionBlob = async () => {
    const img = loadedImageRef.current;
    if (!img || !sourceFile) throw new Error("No image loaded.");
    const { result, durationMs } = await timedAsync(async () => {
      const outCanvas = document.createElement("canvas");
      const dims = renderEditorToCanvas(
        outCanvas,
        img,
        natSize.w,
        natSize.h,
        editorState,
        1 // Always export at FULL logical resolution
      );
      const blob = await encodeCanvasToBlob(outCanvas, outputFormat, quality);
      const format = resolveBlobFormat(blob, outputFormat);
      return {
        blob,
        format,
        width: dims.width,
        height: dims.height,
      };
    });
    return { ...result, durationMs };
  };

  const handleDownload = async () => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    try {
      const res = await renderFullResolutionBlob();
      const filename = buildOutputFilename(
        sourceFile.name,
        res.format,
        undefined,
        EDITOR_TOOL.filenameSuffix
      );
      triggerBlobDownload(res.blob, filename);
      addHistoryItem({
        toolId: EDITOR_TOOL.id,
        toolLabel: EDITOR_TOOL.shortName,
        name: sourceFile.name,
        sizeBytes: sourceFile.size,
        width: res.width,
        height: res.height,
        originalBlob: sourceFile,
        outputBlob: res.blob,
        outputFormat: res.format,
        filenameSuffix: EDITOR_TOOL.filenameSuffix,
        durationMs: res.durationMs,
        metaLabel: `${res.width}×${res.height}`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenCompare = async () => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    try {
      const res = await renderFullResolutionBlob();
      if (compareUrlRef.current) URL.revokeObjectURL(compareUrlRef.current);
      const url = URL.createObjectURL(res.blob);
      compareUrlRef.current = url;
      setCompareUrl(url);
      setCompareBlob(res.blob);
      setCompareFormat(res.format);
      setCompareDims({ w: res.width, h: res.height });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Compare failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSend = async (targetToolId: ToolId) => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    setSendOpen(false);
    try {
      const res = await renderFullResolutionBlob();
      const filename = buildOutputFilename(
        sourceFile.name,
        res.format,
        undefined,
        EDITOR_TOOL.filenameSuffix
      );
      sendToTool(targetToolId, [blobToFile(res.blob, filename)]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const sendTargets = useMemo(() => getSendToTargets("editor"), []);

  const adjustmentSliders: Array<{
    key: keyof EditorAdjustments;
    label: string;
    min: number;
    max: number;
    suffix: string;
  }> = [
    { key: "brightness", label: "Brightness", min: 50, max: 150, suffix: "%" },
    { key: "contrast", label: "Contrast", min: 50, max: 150, suffix: "%" },
    { key: "saturation", label: "Saturation", min: 0, max: 200, suffix: "%" },
    { key: "warmth", label: "Warmth", min: -50, max: 50, suffix: "" },
    { key: "blur", label: "Blur", min: 0, max: 20, suffix: "px" },
    { key: "grayscale", label: "Grayscale", min: 0, max: 100, suffix: "%" },
    { key: "sepia", label: "Sepia", min: 0, max: 100, suffix: "%" },
    { key: "vignette", label: "Vignette", min: 0, max: 100, suffix: "%" },
  ];

  const outDims = useMemo(() => {
    if (natSize.w <= 0) return { outW: 0, outH: 0 };
    const d = computeOutputDimensionsForFrame(natSize.w, natSize.h, editorState.frame);
    return { outW: d.outW, outH: d.outH };
  }, [editorState.frame, natSize.h, natSize.w]);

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
        if (f) loadFile(f);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFile(f);
          e.target.value = "";
        }}
      />

      <SiteHeader
        subtitle={EDITOR_TOOL.name}
        showPrivacyBadge={!sourceFile}
        desktopActions={
          sourceFile ? (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                disabled={past.length === 0}
                onClick={handleUndo}
                aria-label="Undo"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-900 disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={future.length === 0}
                onClick={handleRedo}
                aria-label="Redo"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-900 disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleOpenCompare()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Compare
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
                Export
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

        {!sourceUrl ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Edit cleanly at full resolution.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Adjust lighting, warmth, vignette, presets, frames, vector shapes,
              and text with lightweight undo/redo right inside your browser.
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
                Open Photo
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
          <div className="flex flex-col gap-4">
            {/* Mobile Action Bar */}
            <div className="grid grid-cols-5 gap-1.5 sm:hidden">
              <button
                type="button"
                disabled={past.length === 0}
                onClick={handleUndo}
                aria-label="Undo"
                className="flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={future.length === 0}
                onClick={handleRedo}
                aria-label="Redo"
                className="flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 disabled:opacity-35"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleOpenCompare()}
                className="flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 text-[11px] font-medium"
              >
                Diff
              </button>
              <button
                type="button"
                onClick={() => setSendOpen(true)}
                className="flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 text-[11px] font-medium"
              >
                Send
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownload()}
                className="flex items-center justify-center rounded-xl bg-emerald-500 py-2.5 text-[11px] font-bold text-zinc-950"
              >
                Save
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Preview Canvas */}
              <div className="flex flex-col gap-2 lg:col-span-2">
                <div className="checkerboard flex min-h-[300px] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-3 sm:p-5">
                  <canvas
                    ref={previewCanvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
                    className="max-h-[68vh] w-auto max-w-full cursor-move touch-none rounded-lg shadow-2xl"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>
                    Export size: <strong className="text-zinc-300">{outDims.outW}×{outDims.outH} px</strong> (undo steps: {past.length}/{MAX_HISTORY_STEPS})
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-emerald-400 hover:underline"
                  >
                    Replace image
                  </button>
                </div>
                {outDims.outW * outDims.outH > 16_777_216 && (
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                    Large export ({outDims.outW}×{outDims.outH} px) exceeds iOS
                    Safari&apos;s safe 16 MP canvas ceiling—resize first if mobile
                    export returns blank.
                  </p>
                )}
              </div>

              {/* Right Sidebar */}
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                  {/* Tab Pills */}
                  <div className="mb-4 grid grid-cols-3 rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                    {(
                      [
                        { id: "adjust", label: "Adjust" },
                        { id: "frame", label: "Frame" },
                        { id: "overlays", label: "Overlays" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`rounded-lg py-1.5 font-semibold transition ${
                          activeTab === t.id
                            ? "bg-zinc-800 text-emerald-300"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {activeTab === "adjust" && (
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {FILTER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              commitChange((prev) => ({
                                ...prev,
                                adjustments: { ...preset.adjustments },
                              }))
                            }
                            className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col gap-2.5 pt-1">
                        {adjustmentSliders.map((s) => (
                          <label
                            key={s.key}
                            className="flex flex-col gap-1 text-[11px] text-zinc-400"
                          >
                            <div className="flex justify-between">
                              <span>{s.label}</span>
                              <span className="font-mono text-zinc-200">
                                {editorState.adjustments[s.key]}
                                {s.suffix}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={s.min}
                              max={s.max}
                              value={editorState.adjustments[s.key]}
                              onPointerDown={beginSliderDrag}
                              onPointerUp={endSliderDrag}
                              onPointerCancel={endSliderDrag}
                              onBlur={endSliderDrag}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setEditorState((prev) => ({
                                  ...prev,
                                  adjustments: {
                                    ...prev.adjustments,
                                    [s.key]: val,
                                  },
                                }));
                              }}
                              className="w-full accent-emerald-500"
                            />
                          </label>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          commitChange((prev) => ({
                            ...prev,
                            adjustments: { ...DEFAULT_ADJUSTMENTS },
                          }))
                        }
                        className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Adjustments
                      </button>
                    </div>
                  )}

                  {activeTab === "frame" && (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: "none", label: "None" },
                            { id: "solid", label: "Solid Border" },
                            { id: "rounded", label: "Rounded Matte" },
                            { id: "polaroid", label: "Polaroid" },
                          ] as const
                        ).map((style) => (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() =>
                              commitChange((prev) => ({
                                ...prev,
                                frame: {
                                  ...prev.frame,
                                  style: style.id as EditorFrameStyle,
                                },
                              }))
                            }
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                              editorState.frame.style === style.id
                                ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                                : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            {style.label}
                          </button>
                        ))}
                      </div>

                      {editorState.frame.style !== "none" && (
                        <>
                          <label className="flex items-center justify-between text-xs text-zinc-400">
                            Frame Color
                            <input
                              type="color"
                              value={editorState.frame.color}
                              onChange={(e) =>
                                commitChange((prev) => ({
                                  ...prev,
                                  frame: { ...prev.frame, color: e.target.value },
                                }))
                              }
                              className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                            Border Size ({editorState.frame.size}%)
                            <input
                              type="range"
                              min={1}
                              max={15}
                              value={editorState.frame.size}
                              onPointerDown={beginSliderDrag}
                              onPointerUp={endSliderDrag}
                              onChange={(e) => {
                                const size = Number(e.target.value);
                                setEditorState((prev) => ({
                                  ...prev,
                                  frame: { ...prev.frame, size },
                                }));
                              }}
                              className="w-full accent-emerald-500"
                            />
                          </label>
                          {editorState.frame.style === "polaroid" && (
                            <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                              Polaroid Caption
                              <input
                                type="text"
                                value={editorState.frame.caption}
                                onChange={(e) =>
                                  commitChange((prev) => ({
                                    ...prev,
                                    frame: {
                                      ...prev.frame,
                                      caption: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Summer 2026"
                                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                              />
                            </label>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {activeTab === "overlays" && (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-5 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((prev) => ({
                              ...prev,
                              texts: [
                                ...prev.texts,
                                {
                                  id: crypto.randomUUID(),
                                  text: "Label",
                                  xPct: 50,
                                  yPct: 50,
                                  fontSizePct: 7,
                                  color: "#ffffff",
                                  fontFamily: "sans",
                                  bold: true,
                                },
                              ],
                            }))
                          }
                          title="Add text"
                          className="flex flex-col items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-[10px] text-zinc-300 hover:border-emerald-500/40"
                        >
                          <Type className="h-4 w-4" />
                          Text
                        </button>
                        {(
                          [
                            { kind: "rect", label: "Rect", icon: Square },
                            { kind: "circle", label: "Circle", icon: Circle },
                            { kind: "arrow", label: "Arrow", icon: MoveRight },
                            { kind: "star", label: "Star", icon: Star },
                          ] as const
                        ).map((s) => {
                          const Icon = s.icon;
                          return (
                            <button
                              key={s.kind}
                              type="button"
                              onClick={() =>
                                commitChange((prev) => ({
                                  ...prev,
                                  shapes: [
                                    ...prev.shapes,
                                    {
                                      id: crypto.randomUUID(),
                                      kind: s.kind as EditorShapeKind,
                                      xPct: 50,
                                      yPct: 50,
                                      sizePct: 20,
                                      color: "#34d399",
                                      strokeWidth: 2,
                                    },
                                  ],
                                }))
                              }
                              title={`Add ${s.label}`}
                              className="flex flex-col items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-[10px] text-zinc-300 hover:border-emerald-500/40"
                            >
                              <Icon className="h-4 w-4" />
                              {s.label}
                            </button>
                          );
                        })}
                      </div>

                      {editorState.texts.length === 0 &&
                      editorState.shapes.length === 0 ? (
                        <p className="text-[11px] text-zinc-500">
                          Add text or vector stickers above, then drag them
                          directly on the image canvas.
                        </p>
                      ) : (
                        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                          {editorState.texts.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-2"
                            >
                              <input
                                type="text"
                                value={t.text}
                                onChange={(e) =>
                                  commitChange((prev) => ({
                                    ...prev,
                                    texts: prev.texts.map((item) =>
                                      item.id === t.id
                                        ? { ...item, text: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                className="min-w-0 flex-1 bg-transparent text-xs text-zinc-100 focus:outline-none"
                              />
                              <input
                                type="color"
                                value={t.color}
                                onChange={(e) =>
                                  commitChange((prev) => ({
                                    ...prev,
                                    texts: prev.texts.map((item) =>
                                      item.id === t.id
                                        ? { ...item, color: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                              />
                              <button
                                type="button"
                                aria-label="Remove text"
                                onClick={() =>
                                  commitChange((prev) => ({
                                    ...prev,
                                    texts: prev.texts.filter((i) => i.id !== t.id),
                                  }))
                                }
                                className="text-zinc-500 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          {editorState.shapes.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-xs"
                            >
                              <span className="capitalize text-zinc-300">
                                {s.kind}
                              </span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={8}
                                  max={60}
                                  value={s.sizePct}
                                  onPointerDown={beginSliderDrag}
                                  onPointerUp={endSliderDrag}
                                  onChange={(e) => {
                                    const sizePct = Number(e.target.value);
                                    setEditorState((prev) => ({
                                      ...prev,
                                      shapes: prev.shapes.map((item) =>
                                        item.id === s.id
                                          ? { ...item, sizePct }
                                          : item
                                      ),
                                    }));
                                  }}
                                  className="w-20 accent-emerald-500"
                                />
                                <input
                                  type="color"
                                  value={s.color}
                                  onChange={(e) =>
                                    commitChange((prev) => ({
                                      ...prev,
                                      shapes: prev.shapes.map((item) =>
                                        item.id === s.id
                                          ? { ...item, color: e.target.value }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                                <button
                                  type="button"
                                  aria-label="Remove shape"
                                  onClick={() =>
                                    commitChange((prev) => ({
                                      ...prev,
                                      shapes: prev.shapes.filter((i) => i.id !== s.id),
                                    }))
                                  }
                                  className="text-zinc-500 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Export Controls */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={outputFormat}
                      onChange={(e) =>
                        setOutputFormat(e.target.value as OutputFormat)
                      }
                      aria-label="Output format"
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
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {sendOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Send edited image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send edited image to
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

      {compareUrl && sourceUrl && sourceFile && (
        <CompareSlider
          item={{
            id: "editor-compare",
            name: sourceFile.name,
            width: compareDims.w,
            height: compareDims.h,
            originalUrl: sourceUrl,
            resultUrl: compareUrl,
            sizeBytes: sourceFile.size,
            outputSizeBytes: compareBlob?.size,
            metaLabel: `${compareDims.w}×${compareDims.h}`,
          }}
          format={compareFormat}
          filenameSuffix={EDITOR_TOOL.filenameSuffix}
          afterLabel="Edited"
          onClose={() => {
            if (compareUrlRef.current) {
              URL.revokeObjectURL(compareUrlRef.current);
              compareUrlRef.current = null;
            }
            setCompareUrl(null);
            setCompareBlob(null);
          }}
          onDownload={() => void handleDownload()}
        />
      )}
    </div>
  );
}
