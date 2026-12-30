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
  AlertTriangle,
  ArrowRight,
  Brush,
  Download,
  Eraser,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Redo2,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  Undo2,
  UploadCloud,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CompareSlider } from "@/components/CompareSlider";
import { SiteHeader } from "@/components/SiteHeader";
import { useSession } from "@/components/SessionProvider";
import { getSendToTargets, getToolById } from "@/lib/tools-registry";
import {
  cancelActiveInpaint,
  runInpaintImage,
} from "@/lib/image-ops/inpaint-client";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  isSupportedRasterFile,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename } from "@/lib/zip-export";
import type {
  DeblendTone,
  InpaintMode,
  MaskAction,
  MaskPoint,
  MaskToolKind,
  OutputFormat,
  ToolId,
} from "@/types/studio";

const TOOL = getToolById("remove-watermark");
const MAX_HISTORY = 50;
const SAFARI_MAX_SIDE = 4096;
const SAFARI_MAX_MP = 16_000_000;

export function RemoveWatermarkWorkspace() {
  const { addHistoryItem, consumeHandoff, sendToTool } = useSession();

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  // Mask tool state (stored in natural image coordinates for sharp exports)
  const [toolKind, setToolKind] = useState<MaskToolKind>("brush");
  const [brushSize, setBrushSize] = useState<number>(28); // natural px diameter
  const [expandPx, setExpandPx] = useState<number>(2);
  const [showMask, setShowMask] = useState<boolean>(true);
  const [showResult, setShowResult] = useState<boolean>(true);
  const [zoom, setZoom] = useState<1 | 2 | 3>(1);

  const [actions, setActions] = useState<MaskAction[]>([]);
  const [redoStack, setRedoStack] = useState<MaskAction[]>([]);

  // Active gesture preview
  const activeStrokeRef = useRef<MaskPoint[] | null>(null);
  const activeBoxStartRef = useRef<MaskPoint | null>(null);
  const [previewBox, setPreviewBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  // Algorithm settings
  const [mode, setMode] = useState<InpaintMode>("ai");
  const [deblendTone, setDeblendTone] = useState<DeblendTone>("auto");
  const [deblendOpacity, setDeblendOpacity] = useState<number>(40);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState<number>(0.92);

  // Run state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [progressStage, setProgressStage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    w: number;
    h: number;
    format: OutputFormat;
    durationMs: number;
    maskedPixels: number;
    engineLabel: string;
  } | null>(null);

  const [compareOpen, setCompareOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const handoffConsumedRef = useRef(false);

  const clearResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResultBlob(null);
    setResultUrl(null);
    setResultMeta(null);
  }, []);

  const loadFile = useCallback(
    async (file: File) => {
      if (!isSupportedRasterFile(file)) {
        setErrorMsg("Please select a valid JPG, PNG, or WebP image.");
        return;
      }
      cancelActiveInpaint();
      setIsRunning(false);
      setErrorMsg(null);
      clearResult();
      setActions([]);
      setRedoStack([]);
      setShowResult(false);

      if (sourceUrlRef.current) {
        URL.revokeObjectURL(sourceUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      sourceUrlRef.current = nextUrl;
      setSourceFile(file);
      setSourceUrl(nextUrl);
      setNatSize({ w: 0, h: 0 });
    },
    [clearResult]
  );

  // Clean up only local URLs owned by this workspace
  useEffect(() => {
    return () => {
      cancelActiveInpaint();
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  // Consume "Send To..." handoff once
  useEffect(() => {
    if (handoffConsumedRef.current) return;
    handoffConsumedRef.current = true;
    const files = consumeHandoff("remove-watermark");
    if (files.length > 0) {
      const timer = setTimeout(() => {
        void loadFile(files[0]);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [consumeHandoff, loadFile]);

  // Global Ctrl+V paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) void loadFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadFile]);

  // Close Send dialog on Escape
  useEffect(() => {
    if (!sendOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSendOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sendOpen]);

  // Keep overlay canvas sized to displayed image
  const syncDisplaySize = useCallback(() => {
    const el = imgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setDisplaySize({ w: rect.width, h: rect.height });
  }, []);

  useEffect(() => {
    if (!sourceUrl) return;
    window.addEventListener("resize", syncDisplaySize);
    return () => window.removeEventListener("resize", syncDisplaySize);
  }, [sourceUrl, syncDisplaySize]);

  // Redraw mask overlay canvas whenever actions/displaySize/showMask change
  useEffect(() => {
    const canvas = maskCanvasRef.current;
    if (!canvas || natSize.w <= 0 || displaySize.w <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(displaySize.w * dpr));
    canvas.height = Math.max(1, Math.round(displaySize.h * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!showMask) return;

    const sx = canvas.width / natSize.w;
    const sy = canvas.height / natSize.h;

    ctx.save();
    for (const action of actions) {
      ctx.globalCompositeOperation = action.erase
        ? "destination-out"
        : "source-over";
      ctx.fillStyle = "rgba(16, 185, 129, 0.48)";
      ctx.strokeStyle = "rgba(16, 185, 129, 0.48)";

      if (action.kind === "rect") {
        ctx.fillRect(
          action.x * sx,
          action.y * sy,
          action.width * sx,
          action.height * sy
        );
      } else if (action.points.length === 1) {
        ctx.beginPath();
        ctx.arc(
          action.points[0].x * sx,
          action.points[0].y * sy,
          Math.max(1, action.radius * sx),
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else if (action.points.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(2, action.radius * 2 * sx);
        ctx.beginPath();
        ctx.moveTo(action.points[0].x * sx, action.points[0].y * sy);
        for (let i = 1; i < action.points.length; i += 1) {
          ctx.lineTo(action.points[i].x * sx, action.points[i].y * sy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    if (previewBox) {
      ctx.save();
      ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
      ctx.strokeStyle = "rgba(52, 211, 153, 0.95)";
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.fillRect(
        previewBox.x * sx,
        previewBox.y * sy,
        previewBox.w * sx,
        previewBox.h * sy
      );
      ctx.strokeRect(
        previewBox.x * sx,
        previewBox.y * sy,
        previewBox.w * sx,
        previewBox.h * sy
      );
      ctx.restore();
    }
  }, [actions, displaySize.h, displaySize.w, natSize.h, natSize.w, previewBox, showMask]);

  const toNaturalPoint = (e: ReactPointerEvent<HTMLCanvasElement>): MaskPoint | null => {
    const canvas = maskCanvasRef.current;
    if (!canvas || natSize.w <= 0 || natSize.h <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(
      0,
      Math.min(natSize.w, ((e.clientX - rect.left) / rect.width) * natSize.w)
    );
    const y = Math.max(
      0,
      Math.min(natSize.h, ((e.clientY - rect.top) / rect.height) * natSize.h)
    );
    return { x, y };
  };

  const pushAction = (action: MaskAction) => {
    setActions((prev) => {
      const next = [...prev, action];
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
    });
    setRedoStack([]);
  };

  const paintLiveDot = (pt: MaskPoint, isErase: boolean) => {
    const canvas = maskCanvasRef.current;
    if (!canvas || natSize.w <= 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sx = canvas.width / natSize.w;
    const sy = canvas.height / natSize.h;
    ctx.save();
    ctx.globalCompositeOperation = isErase ? "destination-out" : "source-over";
    ctx.fillStyle = "rgba(16, 185, 129, 0.48)";
    ctx.beginPath();
    ctx.arc(pt.x * sx, pt.y * sy, Math.max(1, (brushSize / 2) * sx), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isRunning || natSize.w <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNaturalPoint(e);
    if (!pt) return;

    // Editing the mask while viewing the result switches back to editing the original cleanly
    if (showResult && resultUrl) {
      setShowResult(false);
    }
    setShowMask(true);

    if (toolKind === "box") {
      activeBoxStartRef.current = pt;
      setPreviewBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
    } else {
      activeStrokeRef.current = [pt];
      paintLiveDot(pt, toolKind === "erase");
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = toNaturalPoint(e);
    if (!pt) return;

    if (toolKind === "box" && activeBoxStartRef.current) {
      const s = activeBoxStartRef.current;
      setPreviewBox({
        x: Math.min(s.x, pt.x),
        y: Math.min(s.y, pt.y),
        w: Math.abs(pt.x - s.x),
        h: Math.abs(pt.y - s.y),
      });
      return;
    }

    if (activeStrokeRef.current) {
      const pts = activeStrokeRef.current;
      const last = pts[pts.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        pts.push(pt);
        const canvas = maskCanvasRef.current;
        if (canvas && natSize.w > 0) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            const sx = canvas.width / natSize.w;
            const sy = canvas.height / natSize.h;
            ctx.save();
            ctx.globalCompositeOperation =
              toolKind === "erase" ? "destination-out" : "source-over";
            ctx.strokeStyle = "rgba(16, 185, 129, 0.48)";
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.lineWidth = Math.max(2, brushSize * sx);
            ctx.beginPath();
            ctx.moveTo(last.x * sx, last.y * sy);
            ctx.lineTo(pt.x * sx, pt.y * sy);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }
  };

  const handlePointerUp = () => {
    if (toolKind === "box" && activeBoxStartRef.current) {
      activeBoxStartRef.current = null;
      if (previewBox && previewBox.w >= 4 && previewBox.h >= 4) {
        pushAction({
          id: crypto.randomUUID(),
          kind: "rect",
          erase: false,
          x: previewBox.x,
          y: previewBox.y,
          width: previewBox.w,
          height: previewBox.h,
        });
      }
      setPreviewBox(null);
      return;
    }

    if (activeStrokeRef.current) {
      const pts = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (pts.length > 0) {
        pushAction({
          id: crypto.randomUUID(),
          kind: "stroke",
          erase: toolKind === "erase",
          radius: brushSize / 2,
          points: pts,
        });
      }
    }
  };

  const handleUndo = useCallback(() => {
    setActions((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [last, ...r]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const [first, ...rest] = prev;
      setActions((a) => [...a, first]);
      return rest;
    });
  }, []);

  // Re-sync overlay dimensions when zoom changes
  useEffect(() => {
    const id = requestAnimationFrame(syncDisplaySize);
    return () => cancelAnimationFrame(id);
  }, [syncDisplaySize, zoom]);

  // IOPaint / Photopea-style keyboard shortcuts
  useEffect(() => {
    if (!sourceUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (lower === "b") setToolKind("brush");
      else if (lower === "r") setToolKind("box");
      else if (lower === "e") setToolKind("erase");
      else if (e.key === "[") setBrushSize((s) => Math.max(6, s - 6));
      else if (e.key === "]") setBrushSize((s) => Math.min(140, s + 6));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRedo, handleUndo, sourceUrl]);

  const hasAddMaskAction = useMemo(
    () => actions.some((a) => !a.erase),
    [actions]
  );

  const canvasWarning = useMemo(() => {
    if (natSize.w <= 0) return false;
    return natSize.w > SAFARI_MAX_SIDE || natSize.h > SAFARI_MAX_SIDE || natSize.w * natSize.h > SAFARI_MAX_MP;
  }, [natSize.h, natSize.w]);

  const handleRun = async () => {
    if (!sourceFile || !hasAddMaskAction || isRunning) return;
    setIsRunning(true);
    setErrorMsg(null);
    setFallbackNote(null);
    setProgressPct(5);
    setProgressStage("Preparing mask");

    try {
      const res = await runInpaintImage({
        blob: sourceFile,
        actions,
        expandPx,
        mode,
        deblendTone,
        deblendOpacity: deblendOpacity / 100,
        outputFormat,
        quality,
        onProgress: (pct, stage) => {
          setProgressPct(pct);
          setProgressStage(stage);
        },
      });

      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(res.blob);
      resultUrlRef.current = url;

      const engineLabel =
        res.usedEngine === "ai-wasm"
          ? "AI MI-GAN"
          : res.usedEngine === "heal"
            ? "Seamless Heal"
            : res.usedEngine === "deblend"
              ? `De-blend (${deblendOpacity}%)`
              : "Fast Inpaint";

      setResultBlob(res.blob);
      setResultUrl(url);
      setResultMeta({
        w: res.width,
        h: res.height,
        format: res.format,
        durationMs: res.durationMs,
        maskedPixels: res.maskedPixels,
        engineLabel,
      });
      if (res.fallbackReason) setFallbackNote(res.fallbackReason);
      setShowResult(true);
      setShowMask(false);

      addHistoryItem({
        toolId: TOOL.id,
        toolLabel: TOOL.shortName,
        name: sourceFile.name,
        sizeBytes: sourceFile.size,
        width: res.width,
        height: res.height,
        originalBlob: sourceFile,
        outputBlob: res.blob,
        outputFormat: res.format,
        filenameSuffix: TOOL.filenameSuffix,
        durationMs: res.durationMs,
        metaLabel: engineLabel,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to remove watermark."
      );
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
      TOOL.filenameSuffix
    );
    triggerBlobDownload(resultBlob, filename);
  };

  const handleSend = (targetToolId: ToolId) => {
    if (!resultBlob || !sourceFile || !resultMeta) return;
    const filename = buildOutputFilename(
      sourceFile.name,
      resultMeta.format,
      undefined,
      TOOL.filenameSuffix
    );
    setSendOpen(false);
    sendToTool(targetToolId, [blobToFile(resultBlob, filename)]);
  };

  const sendTargets = useMemo(() => getSendToTargets("remove-watermark"), []);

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
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadFile(f);
          e.target.value = "";
        }}
      />

      <SiteHeader
        subtitle={TOOL.name}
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
                  cancelActiveInpaint();
                  setIsRunning(false);
                  clearResult();
                  setActions([]);
                  setRedoStack([]);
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

        {canvasWarning && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Large image ({natSize.w}×{natSize.h} px). Processing runs locally
              and may be slow on mobile Safari.
            </span>
          </div>
        )}

        {!sourceUrl ? (
          <section className="mx-auto flex max-w-3xl flex-col items-center pt-4 pb-10 text-center sm:pt-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Remove unwanted watermarks.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
              Brush or box over text, logos, date stamps, or small objects to
              cleanly inpaint or de-blend them right in your browser.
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
                isDraggingFile
                  ? "border-emerald-400 bg-emerald-500/10"
                  : "border-zinc-800 bg-zinc-900/35 hover:border-zinc-600 hover:bg-zinc-900/60"
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <UploadCloud className="h-7 w-7" />
              </div>
              <span className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm hover:bg-zinc-200">
                <ImagePlus className="h-4 w-4" />
                Upload Image
              </span>
              <p className="mt-4 text-xs text-zinc-400">
                Supports JPG, PNG, WebP — drag &amp; drop, browse, or{" "}
                <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                  Ctrl+V
                </kbd>
              </p>
            </div>

            <p className="mt-5 text-[11px] text-zinc-500">
              Use only on images you own or have permission to edit. All
              processing happens locally — nothing is uploaded.
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Left Canvas Stage */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2 text-xs text-zinc-300">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setToolKind("brush")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      toolKind === "brush"
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    <Brush className="h-3.5 w-3.5" />
                    Brush
                  </button>
                  <button
                    type="button"
                    onClick={() => setToolKind("box")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      toolKind === "box"
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    <Square className="h-3.5 w-3.5" />
                    Box
                  </button>
                  <button
                    type="button"
                    onClick={() => setToolKind("erase")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      toolKind === "erase"
                        ? "bg-emerald-500 text-zinc-950"
                        : "bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Erase Mask
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
                    <button
                      type="button"
                      aria-label="Zoom out"
                      disabled={zoom === 1}
                      onClick={() => setZoom((z) => (z === 3 ? 2 : 1))}
                      className="rounded p-1 text-zinc-400 hover:text-zinc-100 disabled:opacity-35"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Canvas zoom ${zoom}x`}
                      onClick={() => setZoom((z) => (z === 1 ? 2 : z === 2 ? 3 : 1))}
                      className="min-w-[30px] font-mono font-semibold text-zinc-200 hover:text-white"
                    >
                      {zoom}×
                    </button>
                    <button
                      type="button"
                      aria-label="Zoom in"
                      disabled={zoom === 3}
                      onClick={() => setZoom((z) => (z === 1 ? 2 : 3))}
                      className="rounded p-1 text-zinc-400 hover:text-zinc-100 disabled:opacity-35"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="Undo"
                    disabled={actions.length === 0}
                    onClick={handleUndo}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Redo"
                    disabled={redoStack.length === 0}
                    onClick={handleRedo}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActions([]);
                      setRedoStack([]);
                    }}
                    disabled={actions.length === 0}
                    className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
                  >
                    Clear Mask
                  </button>
                </div>
              </div>

              <div
                className={`checkerboard relative flex min-h-[340px] rounded-2xl border border-zinc-800/80 p-3 sm:min-h-[440px] ${
                  zoom > 1
                    ? "items-start justify-start overflow-auto"
                    : "items-center justify-center overflow-hidden"
                }`}
              >
                <div
                  className={`relative inline-block ${
                    zoom > 1 ? "shrink-0" : "max-w-full"
                  }`}
                  style={zoom > 1 ? { width: `${zoom * 100}%` } : undefined}
                >
                  <img
                    ref={imgRef}
                    src={showResult && resultUrl ? resultUrl : sourceUrl}
                    alt={sourceFile?.name || "Watermark removal workspace"}
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (!showResult || natSize.w === 0) {
                        setNatSize({
                          w: img.naturalWidth,
                          h: img.naturalHeight,
                        });
                      }
                      syncDisplaySize();
                    }}
                    className={`block select-none object-contain ${
                      zoom > 1
                        ? "h-auto w-full"
                        : "max-h-[68vh] w-auto max-w-full"
                    }`}
                    draggable={false}
                  />
                  <canvas
                    ref={maskCanvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={`absolute inset-0 h-full w-full touch-none ${
                      toolKind === "box" ? "cursor-crosshair" : "cursor-cell"
                    }`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                <span>
                  {sourceFile?.name} • {natSize.w}×{natSize.h} px
                  {resultMeta && (
                    <span className="ml-2 font-mono text-emerald-300">
                      {resultMeta.engineLabel} · {formatBytes(resultBlob?.size ?? 0)} ·{" "}
                      {formatDuration(resultMeta.durationMs)}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-zinc-500">
                    • <kbd className="font-mono text-zinc-400">B</kbd> Brush ·{" "}
                    <kbd className="font-mono text-zinc-400">R</kbd> Box ·{" "}
                    <kbd className="font-mono text-zinc-400">E</kbd> Erase ·{" "}
                    <kbd className="font-mono text-zinc-400">[ ]</kbd> Size
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMask((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    {showMask ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    {showMask ? "Hide mask" : "Show mask"}
                  </button>
                  {resultUrl && (
                    <button
                      type="button"
                      onClick={() => setShowResult((v) => !v)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-zinc-800"
                    >
                      {showResult ? "View original" : "View result"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Control Sidebar */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                    Removal Method
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5">
                    {(
                      [
                        {
                          id: "ai",
                          label: "AI Inpaint (MI-GAN)",
                          hint: "Seamless neural reconstruction · 26.8 MB cached once",
                        },
                        {
                          id: "smart",
                          label: "Fast Inpaint",
                          hint: "Instant 0 MB boundary fill for tiny marks",
                        },
                        {
                          id: "heal",
                          label: "Seamless Heal",
                          hint: "Smooth gradient blending for sky & flat walls",
                        },
                        {
                          id: "deblend",
                          label: "De-blend Overlay",
                          hint: "Inverse alpha for translucent stamps",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          mode === opt.id
                            ? "border-emerald-500/60 bg-emerald-500/10 text-white"
                            : "border-zinc-800 bg-zinc-950/80 text-zinc-300 hover:border-zinc-700"
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[11px] text-zinc-400">{opt.hint}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {mode === "deblend" && (
                  <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                    <label className="flex flex-col gap-1 text-xs text-zinc-400">
                      <span className="flex justify-between">
                        <span>Overlay Opacity</span>
                        <span className="font-mono text-zinc-200">
                          {deblendOpacity}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={90}
                        value={deblendOpacity}
                        onChange={(e) =>
                          setDeblendOpacity(Number(e.target.value))
                        }
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Overlay Tone</span>
                      <select
                        value={deblendTone}
                        onChange={(e) =>
                          setDeblendTone(e.target.value as DeblendTone)
                        }
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                      >
                        <option value="auto">Auto detect</option>
                        <option value="light">Light / White</option>
                        <option value="dark">Dark / Black</option>
                      </select>
                    </label>
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1 text-xs text-zinc-400">
                    <span className="flex justify-between">
                      <span>Brush Size</span>
                      <span className="font-mono text-zinc-200">
                        {brushSize} px
                      </span>
                    </span>
                    <input
                      type="range"
                      min={6}
                      max={140}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="accent-emerald-500"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-zinc-400">
                    <span className="flex justify-between">
                      <span>Expand Mask Edge</span>
                      <span className="font-mono text-zinc-200">
                        +{expandPx} px
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={expandPx}
                      onChange={(e) => setExpandPx(Number(e.target.value))}
                      className="accent-emerald-500"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>Format</span>
                    <select
                      value={outputFormat}
                      onChange={(e) =>
                        setOutputFormat(e.target.value as OutputFormat)
                      }
                      className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:outline-none"
                    >
                      <option value="image/png">PNG</option>
                      <option value="image/webp">WebP</option>
                      <option value="image/jpeg">JPG</option>
                    </select>
                  </div>

                  {outputFormat !== "image/png" && (
                    <label className="flex flex-col gap-1 text-xs text-zinc-400">
                      <span className="flex justify-between">
                        <span>Quality</span>
                        <span className="font-mono text-zinc-200">
                          {Math.round(quality * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={100}
                        value={Math.round(quality * 100)}
                        onChange={(e) =>
                          setQuality(Number(e.target.value) / 100)
                        }
                        className="accent-emerald-500"
                      />
                    </label>
                  )}
                </div>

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
                        cancelActiveInpaint();
                        setIsRunning(false);
                      }}
                      className="rounded-xl border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!hasAddMaskAction}
                    onClick={() => void handleRun()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <WandSparkles className="h-4 w-4" />
                    Remove Watermark
                  </button>
                )}

                <p className="text-[11px] text-zinc-500">
                  AI mode uses <code>migan_pipeline_v2</code> (MIT) locally on a
                  focused context crop so unmasked pixels remain bit-for-bit
                  untouched.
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
          aria-label="Send cleaned image to another tool"
          onClick={() => setSendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-xs font-semibold text-zinc-200">
                Send cleaned image to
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
            id: "remove-watermark-compare",
            name: sourceFile.name,
            width: resultMeta.w,
            height: resultMeta.h,
            originalUrl: sourceUrl,
            resultUrl,
            sizeBytes: sourceFile.size,
            outputSizeBytes: resultBlob?.size,
            durationMs: resultMeta.durationMs,
            metaLabel: resultMeta.engineLabel,
          }}
          format={resultMeta.format}
          filenameSuffix={TOOL.filenameSuffix}
          afterLabel="Cleaned"
          onClose={() => setCompareOpen(false)}
          onDownload={handleDownload}
        />
      )}
    </div>
  );
}
