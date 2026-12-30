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
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  ScanFace,
  Send,
  SlidersHorizontal,
  Trash2,
  Undo2,
  UploadCloud,
  X,
} from "lucide-react";
import { CompareSlider } from "@/components/CompareSlider";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  expandAndClampBox,
  naturalToDisplayBox,
  renderRedactedToCanvas,
} from "@/lib/image-ops/blur-face";
import {
  detectFacesInBlob,
  disposeFaceWorker,
} from "@/lib/image-ops/face-detect-client";
import {
  blobToFile,
  encodeCanvasToBlob,
  isSupportedRasterFile,
  resolveBlobFormat,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type {
  OutputFormat,
  RedactionBox,
  RedactionStyle,
  ToolId,
} from "@/types/studio";

const BLUR_TOOL = getToolById("blur-face");

export function BlurFaceWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [undoStack, setUndoStack] = useState<RedactionBox[][]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);

  const [style, setStyle] = useState<RedactionStyle>("blur");
  const [intensity, setIntensity] = useState(55);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.35);
  const [paddingPct, setPaddingPct] = useState(18);
  const [showGuides, setShowGuides] = useState(true);

  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState(0.92);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectStage, setDetectStage] = useState("");
  const [detectNote, setDetectNote] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  const [compareUrl, setCompareUrl] = useState<string | null>(null);
  const [compareBlob, setCompareBlob] = useState<Blob | null>(null);
  const [compareFormat, setCompareFormat] = useState<OutputFormat>("image/png");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const compareUrlRef = useRef<string | null>(null);

  const dragRef = useRef<{
    id: string;
    mode: "move" | "se";
    startClientX: number;
    startClientY: number;
    startBox: RedactionBox;
    snapshot: RedactionBox[];
  } | null>(null);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    compareUrlRef.current = compareUrl;
  }, [compareUrl]);

  useEffect(() => {
    return () => {
      disposeFaceWorker();
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (compareUrlRef.current) URL.revokeObjectURL(compareUrlRef.current);
    };
  }, []);

  // Recompute enabled flag when confidence threshold changes for auto-detected boxes
  const effectiveBoxes = useMemo(
    () =>
      boxes.map((b) =>
        b.source === "auto" && b.score !== undefined
          ? { ...b, enabled: b.enabled && b.score >= confidenceThreshold }
          : b
      ),
    [boxes, confidenceThreshold]
  );

  // Render preview canvas
  useEffect(() => {
    const img = loadedImageRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || natSize.w <= 0 || natSize.h <= 0) return;

    try {
      renderRedactedToCanvas(
        canvas,
        img,
        natSize.w,
        natSize.h,
        effectiveBoxes,
        style,
        intensity,
        paddingPct
      );
      const nextW = canvas.clientWidth;
      const nextH = canvas.clientHeight;
      setDisplaySize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    } catch (err) {
      setDetectNote(
        err instanceof Error
          ? `Preview error: ${err.message}`
          : "Preview could not render."
      );
    }
  }, [effectiveBoxes, intensity, natSize.h, natSize.w, paddingPct, style]);

  // Track canvas resize for natural <-> display overlay boxes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => {
      const nextW = canvas.clientWidth;
      const nextH = canvas.clientHeight;
      setDisplaySize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    };
    const ro = new ResizeObserver(update);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [sourceUrl]);

  const runDetection = useCallback(async (file: File) => {
    setIsDetecting(true);
    setDetectStage("Starting detector");
    setDetectNote(null);
    try {
      const res = await detectFacesInBlob(file, (stage) =>
        setDetectStage(stage)
      );
      const autoBoxes: RedactionBox[] = res.faces.map((f) => ({
        id: crypto.randomUUID(),
        x: f.x,
        y: f.y,
        width: f.width,
        height: f.height,
        source: "auto",
        score: f.score,
        enabled: true,
      }));
      setBoxes((prev) => [
        ...prev.filter((b) => b.source === "manual"),
        ...autoBoxes,
      ]);
      if (autoBoxes.length === 0) {
        setDetectNote("No faces detected automatically. Use 'Add Box' to redact any region.");
      } else {
        setDetectNote(
          `Detected ${autoBoxes.length} candidate face region(s). Adjust threshold or click boxes to toggle.`
        );
      }
    } catch (err) {
      setDetectNote(
        err instanceof Error
          ? `${err.message} You can still draw manual redaction boxes.`
          : "Auto-detection unavailable — use manual boxes."
      );
    } finally {
      setIsDetecting(false);
    }
  }, []);

  const loadFile = useCallback(
    (file: File) => {
      if (!isSupportedRasterFile(file)) {
        setDetectNote("Please choose a JPG, PNG, or WebP image.");
        return;
      }
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      setSourceFile(file);
      setSourceUrl(url);
      setBoxes([]);
      setUndoStack([]);
      setSelectedBoxId(null);
      setDetectNote(null);

      const img = new Image();
      img.onload = () => {
        loadedImageRef.current = img;
        setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
        void runDetection(file);
      };
      img.src = url;
    },
    [runDetection]
  );

  // Consume "Send To..." handoff
  const handoffDoneRef = useRef(false);
  useEffect(() => {
    if (handoffDoneRef.current) return;
    handoffDoneRef.current = true;
    const files = consumeHandoff("blur-face");
    if (files.length > 0) {
      const t = setTimeout(() => loadFile(files[0]), 0);
      return () => clearTimeout(t);
    }
  }, [consumeHandoff, loadFile]);

  // Global clipboard paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) loadFile(file);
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

  const addManualBox = () => {
    if (natSize.w <= 0) return;
    setUndoStack((prev) => [...prev.slice(-29), boxes]);
    const w = Math.max(40, Math.round(natSize.w * 0.22));
    const h = Math.max(40, Math.round(natSize.h * 0.16));
    const next: RedactionBox = {
      id: crypto.randomUUID(),
      x: Math.round((natSize.w - w) / 2),
      y: Math.round((natSize.h - h) / 2),
      width: w,
      height: h,
      source: "manual",
      enabled: true,
    };
    setBoxes((prev) => [...prev, next]);
    setSelectedBoxId(next.id);
    setShowGuides(true);
  };

  const handleBoxPointerDown = (
    box: RedactionBox,
    mode: "move" | "se",
    e: ReactPointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedBoxId(box.id);
    dragRef.current = {
      id: box.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox: box,
      snapshot: boxes,
    };
  };

  const handleBoxPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || displaySize.w <= 0 || displaySize.h <= 0) return;
    const dxNat = ((e.clientX - drag.startClientX) / displaySize.w) * natSize.w;
    const dyNat = ((e.clientY - drag.startClientY) / displaySize.h) * natSize.h;

    const updated =
      drag.mode === "move"
        ? expandAndClampBox(
            {
              x: drag.startBox.x + dxNat,
              y: drag.startBox.y + dyNat,
              width: drag.startBox.width,
              height: drag.startBox.height,
            },
            0,
            natSize.w,
            natSize.h
          )
        : expandAndClampBox(
            {
              x: drag.startBox.x,
              y: drag.startBox.y,
              width: Math.max(20, drag.startBox.width + dxNat),
              height: Math.max(20, drag.startBox.height + dyNat),
            },
            0,
            natSize.w,
            natSize.h
          );

    setBoxes((prev) =>
      prev.map((b) => (b.id === drag.id ? { ...b, ...updated } : b))
    );
  };

  const handleBoxPointerUp = () => {
    if (dragRef.current) {
      setUndoStack((prev) => [...prev.slice(-29), dragRef.current!.snapshot]);
      dragRef.current = null;
    }
  };

  const exportBlob = async () => {
    const img = loadedImageRef.current;
    if (!img || !sourceFile) throw new Error("No image loaded.");
    const outCanvas = document.createElement("canvas");
    renderRedactedToCanvas(
      outCanvas,
      img,
      natSize.w,
      natSize.h,
      effectiveBoxes,
      style,
      intensity,
      paddingPct
    );
    const blob = await encodeCanvasToBlob(outCanvas, outputFormat, quality);
    return {
      blob,
      format: resolveBlobFormat(blob, outputFormat),
    };
  };

  const handleDownload = async () => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    try {
      const { blob, format } = await exportBlob();
      const filename = buildOutputFilename(
        sourceFile.name,
        format,
        undefined,
        BLUR_TOOL.filenameSuffix
      );
      triggerBlobDownload(blob, filename);
      addHistoryItem({
        toolId: BLUR_TOOL.id,
        toolLabel: BLUR_TOOL.shortName,
        name: sourceFile.name,
        sizeBytes: sourceFile.size,
        width: natSize.w,
        height: natSize.h,
        originalBlob: sourceFile,
        outputBlob: blob,
        outputFormat: format,
        filenameSuffix: BLUR_TOOL.filenameSuffix,
        metaLabel: `${effectiveBoxes.filter((b) => b.enabled).length} region(s) (${style})`,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenCompare = async () => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    try {
      const { blob, format } = await exportBlob();
      if (compareUrlRef.current) URL.revokeObjectURL(compareUrlRef.current);
      const url = URL.createObjectURL(blob);
      compareUrlRef.current = url;
      setCompareUrl(url);
      setCompareBlob(blob);
      setCompareFormat(format);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSend = async (targetToolId: ToolId) => {
    if (!sourceFile || isExporting) return;
    setIsExporting(true);
    setSendOpen(false);
    try {
      const { blob, format } = await exportBlob();
      const filename = buildOutputFilename(
        sourceFile.name,
        format,
        undefined,
        BLUR_TOOL.filenameSuffix
      );
      sendToTool(targetToolId, [blobToFile(blob, filename)]);
    } finally {
      setIsExporting(false);
    }
  };

  const sendTargets = useMemo(() => getSendToTargets("blur-face"), []);
  const activeCount = effectiveBoxes.filter((b) => b.enabled).length;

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
        subtitle={BLUR_TOOL.name}
        showPrivacyBadge={!sourceFile}
        desktopActions={
          sourceFile ? (
            <div className="hidden items-center gap-2 sm:flex">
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
        {!sourceUrl ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Redact faces &amp; private details locally.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Auto-detect faces with YuNet ONNX (227 KB, cached once) or draw
              manual boxes for license plates, addresses, and text—zero uploads.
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
                Choose Photo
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
            {/* Interactive Canvas + Overlay Boxes */}
            <div className="flex flex-col gap-3 lg:col-span-2">
              <div className="checkerboard flex min-h-[300px] items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 p-4">
                <div className="relative inline-block max-w-full select-none touch-none">
                  <canvas
                    ref={canvasRef}
                    className="block max-h-[65vh] w-auto max-w-full rounded-lg"
                  />

                  {showGuides &&
                    displaySize.w > 0 &&
                    effectiveBoxes
                      .filter(
                        (b) =>
                          b.source === "manual" ||
                          (b.score ?? 1) >= confidenceThreshold
                      )
                      .map((box) => {
                        const expanded = expandAndClampBox(
                          box,
                          box.source === "auto" ? paddingPct : 0,
                          natSize.w,
                          natSize.h
                        );
                        const d = naturalToDisplayBox(
                          expanded,
                          displaySize.w,
                          displaySize.h,
                          natSize.w,
                          natSize.h
                        );
                        const selected = selectedBoxId === box.id;
                        return (
                          <div
                            key={box.id}
                            onPointerDown={(e) =>
                              handleBoxPointerDown(box, "move", e)
                            }
                            onPointerMove={handleBoxPointerMove}
                            onPointerUp={handleBoxPointerUp}
                            onPointerCancel={handleBoxPointerUp}
                            style={{
                              left: `${d.x}px`,
                              top: `${d.y}px`,
                              width: `${d.width}px`,
                              height: `${d.height}px`,
                            }}
                            className={`absolute cursor-move border-2 touch-none ${
                              box.enabled
                                ? selected
                                  ? "border-emerald-400"
                                  : "border-rose-400/90"
                                : "border-dashed border-zinc-400/70"
                            }`}
                          >
                            <div
                              onPointerDown={(e) =>
                                handleBoxPointerDown(box, "se", e)
                              }
                              onPointerMove={handleBoxPointerMove}
                              onPointerUp={handleBoxPointerUp}
                              onPointerCancel={handleBoxPointerUp}
                              className="absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-zinc-950 bg-emerald-400 touch-none"
                            />
                          </div>
                        );
                      })}
                </div>
              </div>

              {isDetecting && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {detectStage}
                </div>
              )}

              {detectNote && !isDetecting && (
                <p className="text-[11px] text-zinc-400">{detectNote}</p>
              )}
            </div>

            {/* Sidebar Controls */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isDetecting}
                    onClick={() => sourceFile && void runDetection(sourceFile)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2 text-xs font-semibold text-zinc-100 hover:border-emerald-500/40 disabled:opacity-50"
                  >
                    <ScanFace className="h-3.5 w-3.5 text-emerald-400" />
                    Re-Detect
                  </button>
                  <button
                    type="button"
                    onClick={addManualBox}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Box
                  </button>
                </div>

                <div>
                  <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    Redaction Style
                  </span>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "blur", label: "Blur" },
                        { id: "pixelate", label: "Pixelate" },
                        { id: "blackout", label: "Blackout" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStyle(s.id)}
                        className={`rounded-xl border py-1.5 text-xs font-semibold transition ${
                          style === s.id
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {style !== "blackout" && (
                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    <div className="flex justify-between">
                      <span>Intensity</span>
                      <span className="font-mono text-zinc-200">{intensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={intensity}
                      onChange={(e) => setIntensity(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                )}

                <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                  <div className="flex justify-between">
                    <span>Auto Confidence Threshold</span>
                    <span className="font-mono text-zinc-200">
                      {Math.round(confidenceThreshold * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={90}
                    value={Math.round(confidenceThreshold * 100)}
                    onChange={(e) =>
                      setConfidenceThreshold(Number(e.target.value) / 100)
                    }
                    className="w-full accent-emerald-500"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                  <div className="flex justify-between">
                    <span>Expand Face Padding</span>
                    <span className="font-mono text-zinc-200">+{paddingPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={paddingPct}
                    onChange={(e) => setPaddingPct(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </label>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setShowGuides((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
                  >
                    {showGuides ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {showGuides ? "Hide box guides" : "Show box guides"}
                  </button>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={undoStack.length === 0}
                      onClick={() => {
                        setUndoStack((prev) => {
                          if (prev.length === 0) return prev;
                          setBoxes(prev[prev.length - 1]);
                          return prev.slice(0, -1);
                        });
                      }}
                      aria-label="Undo last box edit"
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 disabled:opacity-35"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={boxes.length === 0}
                      onClick={() => {
                        setUndoStack((prev) => [...prev.slice(-29), boxes]);
                        setBoxes([]);
                      }}
                      aria-label="Clear all boxes"
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:text-rose-400 disabled:opacity-35"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Region list */}
                <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto border-t border-zinc-800/70 pt-3">
                  <p className="text-[11px] font-medium text-zinc-400">
                    Active regions: {activeCount} / {boxes.length}
                  </p>
                  {boxes.map((box, idx) => (
                    <div
                      key={box.id}
                      className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-[11px] ${
                        selectedBoxId === box.id
                          ? "border-emerald-500/40 bg-zinc-950"
                          : "border-zinc-800 bg-zinc-950/60"
                      }`}
                    >
                      <label className="flex items-center gap-2 text-zinc-200">
                        <input
                          type="checkbox"
                          checked={box.enabled}
                          onChange={(e) => {
                            setUndoStack((prev) => [...prev.slice(-29), boxes]);
                            setBoxes((prev) =>
                              prev.map((b) =>
                                b.id === box.id
                                  ? { ...b, enabled: e.target.checked }
                                  : b
                              )
                            );
                          }}
                          className="accent-emerald-500"
                        />
                        {box.source === "auto"
                          ? `Face #${idx + 1} (${Math.round((box.score ?? 0) * 100)}%)`
                          : `Manual #${idx + 1}`}
                      </label>
                      <button
                        type="button"
                        aria-label="Delete region"
                        onClick={() => {
                          setUndoStack((prev) => [...prev.slice(-29), boxes]);
                          setBoxes((prev) => prev.filter((b) => b.id !== box.id));
                        }}
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Export Controls */}
                <div className="grid grid-cols-2 gap-2 border-t border-zinc-800/70 pt-3">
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

                <div className="flex gap-1.5 sm:hidden">
                  <button
                    type="button"
                    onClick={() => void handleOpenCompare()}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium"
                  >
                    Compare
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendOpen(true)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium"
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleDownload()}
                    className="flex-1 rounded-xl bg-emerald-500 py-2 text-xs font-bold text-zinc-950"
                  >
                    Export
                  </button>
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
          aria-label="Send redacted image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send redacted image to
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
            id: "blur-compare",
            name: sourceFile.name,
            width: natSize.w,
            height: natSize.h,
            originalUrl: sourceUrl,
            resultUrl: compareUrl,
            sizeBytes: sourceFile.size,
            outputSizeBytes: compareBlob?.size,
            metaLabel: `${activeCount} region(s) (${style})`,
          }}
          format={compareFormat}
          filenameSuffix={BLUR_TOOL.filenameSuffix}
          afterLabel="Redacted"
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
