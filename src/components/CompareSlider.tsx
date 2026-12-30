"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  Layers,
  MoveHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { BackgroundSettings, ToolOutputMime } from "@/types/studio";
import {
  buildOutputFilename,
  formatBytes,
  formatDuration,
} from "@/lib/zip-export";

export interface ComparableItem {
  id: string;
  name: string;
  width?: number;
  height?: number;
  originalUrl: string;
  resultUrl?: string;
  sizeBytes?: number;
  outputSizeBytes?: number;
  durationMs?: number;
  metaLabel?: string;
}

interface CompareSliderProps {
  item: ComparableItem | null;
  background?: BackgroundSettings;
  format?: ToolOutputMime;
  filenameSuffix?: string;
  afterLabel?: string;
  onClose: () => void;
  onDownload: (id: string) => void;
}

type ViewMode = "split" | "original" | "after";

export function CompareSlider({
  item,
  background = { mode: "transparent", color: "#ffffff" },
  format = "image/png",
  filenameSuffix = "_no_bg",
  afterLabel = "Cutout",
  onClose,
  onDownload,
}: CompareSliderProps) {
  const [splitPercent, setSplitPercent] = useState(50);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [zoom, setZoom] = useState<1 | 2 | 4>(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "1") setZoom(1);
      else if (e.key === "2") setZoom(2);
      else if (e.key === "4") setZoom(4);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item || !item.resultUrl) return null;

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(0, Math.min(100, raw)));
  };

  const cutoutBackdropStyle =
    background.mode === "color"
      ? { backgroundColor: background.color }
      : undefined;

  const outputFilename = buildOutputFilename(
    item.name,
    format,
    undefined,
    filenameSuffix
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${item.name}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl xl:max-w-[80vw] 2xl:max-w-[1440px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-zinc-100">
              {outputFilename}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {item.width && item.height ? `${item.width} × ${item.height} px` : ""}
              {item.sizeBytes !== undefined && item.outputSizeBytes !== undefined
                ? ` • ${formatBytes(item.sizeBytes)} → ${formatBytes(item.outputSizeBytes)}`
                : item.outputSizeBytes !== undefined
                  ? ` • ${formatBytes(item.outputSizeBytes)} output`
                  : ""}
              {item.metaLabel ? ` • ${item.metaLabel}` : ""}
              {item.durationMs !== undefined
                ? ` • ${formatDuration(item.durationMs)}`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Squoosh-style Zoom toggle */}
            <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom === 1}
                onClick={() => setZoom((z) => (z === 4 ? 2 : 1))}
                className="rounded-md p-1 text-zinc-400 transition hover:text-zinc-100 disabled:opacity-35"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => (z === 1 ? 2 : z === 2 ? 4 : 1))}
                aria-label={`Zoom level ${zoom}x`}
                className="min-w-[34px] rounded-md px-1 font-mono text-[11px] font-semibold text-zinc-200 hover:text-white"
              >
                {zoom}×
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom === 4}
                onClick={() => setZoom((z) => (z === 1 ? 2 : 4))}
                className="rounded-md p-1 text-zinc-400 transition hover:text-zinc-100 disabled:opacity-35"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
              {(
                [
                  { id: "split", label: "Split" },
                  { id: "original", label: "Original" },
                  { id: "after", label: afterLabel },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    viewMode === mode.id
                      ? "bg-zinc-800 text-white shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onDownload(item.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Comparison Canvas */}
        <div
          className={`relative flex flex-1 bg-zinc-950 p-3 sm:p-6 ${
            zoom > 1
              ? "items-start justify-start overflow-auto"
              : "items-center justify-center overflow-hidden"
          }`}
        >
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              if (viewMode !== "split") return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSplitFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current || viewMode !== "split") return;
              updateSplitFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            style={{
              ...cutoutBackdropStyle,
              ...(zoom > 1 ? { width: `${zoom * 100}%`, flexShrink: 0 } : {}),
            }}
            className={`relative select-none overflow-hidden rounded-xl border border-zinc-800 ${
              background.mode === "transparent" ? "checkerboard" : ""
            } ${viewMode === "split" ? "cursor-ew-resize touch-none" : ""}`}
          >
            <img
              src={viewMode === "original" ? item.originalUrl : item.resultUrl}
              alt={
                viewMode === "original"
                  ? `Original ${item.name}`
                  : `${afterLabel} ${item.name}`
              }
              draggable={false}
              className={`block object-contain ${
                zoom > 1 ? "w-full h-auto" : "max-h-[68vh] max-w-full"
              }`}
            />

            {viewMode === "split" && (
              <>
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden bg-zinc-950"
                  style={{
                    clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
                  }}
                >
                  <img
                    src={item.originalUrl}
                    alt={`Original ${item.name}`}
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.8)]"
                  style={{ left: `${splitPercent}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-zinc-950/90 text-white shadow-lg">
                    <MoveHorizontal className="h-4 w-4" />
                  </div>
                </div>

                <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-zinc-200 backdrop-blur-sm">
                  Original
                </span>
                <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-emerald-500/90 px-2 py-0.5 text-[11px] font-semibold text-zinc-950">
                  <Layers className="h-3 w-3" />
                  {afterLabel}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
