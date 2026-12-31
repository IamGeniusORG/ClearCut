"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, ImagePlus, Stamp } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import {
  PdfPageGrid,
  type PdfGridPageItem,
} from "@/components/pdf/PdfPageGrid";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import {
  decodeSvgToImageElement,
  formatBytes,
  formatDuration,
  isSvgFile,
  triggerBlobDownload,
} from "@/lib/media-utils";
import {
  resetPdfWorker,
  runAddPdfWatermark,
} from "@/lib/pdf-ops/pdf-worker-client";
import type { PdfWatermarkPosition } from "@/lib/pdf-ops/watermark";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

const ANCHORS: Array<{ id: Exclude<PdfWatermarkPosition, "tiled">; label: string }> = [
  { id: "top-left", label: "↖" },
  { id: "top-center", label: "↑" },
  { id: "top-right", label: "↗" },
  { id: "center-left", label: "←" },
  { id: "center", label: "•" },
  { id: "center-right", label: "→" },
  { id: "bottom-left", label: "↙" },
  { id: "bottom-center", label: "↓" },
  { id: "bottom-right", label: "↘" },
];

async function rasterizeWatermarkImage(
  file: File
): Promise<{ bytes: Uint8Array; mime: "image/png" | "image/jpeg" }> {
  const mime = file.type.toLowerCase();
  if (mime === "image/png") {
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: "image/png" };
  }
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: "image/jpeg" };
  }
  // Rasterize WebP / SVG / other images cleanly to PNG for pdf-lib
  const canvas = document.createElement("canvas");
  if (isSvgFile(file)) {
    const decoded = await decodeSvgToImageElement(file);
    try {
      canvas.width = Math.min(2048, decoded.width);
      canvas.height = Math.min(2048, decoded.height);
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
    } finally {
      decoded.cleanup();
    }
  } else {
    const bitmap = await createImageBitmap(file);
    try {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(bitmap, 0, 0);
    } finally {
      bitmap.close();
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not rasterize image."))),
      "image/png"
    );
  });
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: "image/png" };
}

export function PdfWatermarkWorkspace() {
  const pdf = usePdfDocument();
  const [mode, setMode] = useState<"text" | "image">("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [fontSize, setFontSize] = useState(44);
  const [colorHex, setColorHex] = useState("#0f172a");
  const [wmImageName, setWmImageName] = useState<string | null>(null);
  const [wmImageBytes, setWmImageBytes] = useState<Uint8Array | null>(null);
  const [wmImageMime, setWmImageMime] = useState<"image/png" | "image/jpeg">("image/png");
  const [imageScale, setImageScale] = useState(0.28);
  const [opacity, setOpacity] = useState(0.25);
  const [rotationDeg, setRotationDeg] = useState(35);
  const [position, setPosition] = useState<PdfWatermarkPosition>("center");
  const [scope, setScope] = useState<"all" | "odd" | "even" | "first" | "custom">("all");
  const [customExpression, setCustomExpression] = useState("1");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    stampedCount: number;
    durationMs: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const previewItems = useMemo<PdfGridPageItem[]>(() => {
    if (!pdf.loaded) return [];
    return Array.from({ length: Math.min(pdf.loaded.pageCount, 8) }, (_, i) => ({
      uid: `p-${i}`,
      sourceIndex: 0,
      pageIndex: i,
      rotation: 0,
    }));
  }, [pdf.loaded]);

  const handleImagePick = async (file: File) => {
    try {
      const prepared = await rasterizeWatermarkImage(file);
      setWmImageBytes(prepared.bytes);
      setWmImageMime(prepared.mime);
      setWmImageName(file.name);
      pdf.setError(null);
    } catch (err) {
      pdf.setError(
        err instanceof Error ? err.message : "Could not load watermark image."
      );
    }
  };

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setResult(null);
    setProcessing(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const out = await runAddPdfWatermark(
        pdf.loaded.bytes,
        {
          mode,
          text,
          fontSize,
          colorHex,
          imageBytes: wmImageBytes ?? undefined,
          imageMime: wmImageMime,
          imageScale,
          opacity,
          rotationDeg,
          position,
          scope,
          customExpression,
        },
        controller.signal
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_watermarked", "pdf"),
        stampedCount: out.stampedCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(
        err instanceof Error ? err.message : "Failed to apply watermark."
      );
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Watermark PDF"
      description="Stamp text or logo image watermarks onto PDF pages with opacity, rotation, tiling, and page scope."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => {
        setResult(null);
        void pdf.loadFile(files[0]);
      }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : "Applying watermark…"}
      onCancel={() => {
        abortRef.current?.abort();
        resetPdfWorker();
      }}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-1.5">
            {(["text", "image"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-lg border py-2 text-xs font-semibold capitalize transition ${
                  mode === m
                    ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                    : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {mode === "text" ? (
            <div className="space-y-2.5 text-xs">
              <label className="block text-zinc-300">
                Watermark text
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </label>
              <div className="grid grid-cols-[1fr_72px] gap-2">
                <label className="text-zinc-300">
                  Size: <span className="font-mono text-white">{fontSize} pt</span>
                  <input
                    type="range"
                    min={12}
                    max={96}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="mt-1 w-full accent-emerald-500"
                  />
                </label>
                <label className="text-zinc-300">
                  Color
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-0.5"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              <input
                ref={imgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImagePick(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 px-3 py-3 text-xs font-semibold text-zinc-200 hover:border-emerald-500/60"
              >
                <ImagePlus className="h-4 w-4 text-emerald-400" />
                {wmImageName ?? "Upload PNG / JPG / WebP / SVG"}
              </button>
              <label className="block text-zinc-300">
                Width:{" "}
                <span className="font-mono text-white">
                  {Math.round(imageScale * 100)}%
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={0.8}
                  step={0.02}
                  value={imageScale}
                  onChange={(e) => setImageScale(Number(e.target.value))}
                  className="mt-1 w-full accent-emerald-500"
                />
              </label>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>Placement</span>
              <button
                type="button"
                onClick={() =>
                  setPosition(position === "tiled" ? "center" : "tiled")
                }
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  position === "tiled"
                    ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                    : "border-zinc-700 bg-zinc-950 text-zinc-300"
                }`}
              >
                Tiled Grid
              </button>
            </div>
            {position !== "tiled" && (
              <div className="grid grid-cols-3 gap-1.5">
                {ANCHORS.map((anchor) => (
                  <button
                    key={anchor.id}
                    type="button"
                    onClick={() => setPosition(anchor.id)}
                    aria-label={anchor.id}
                    className={`rounded-lg border py-1.5 text-sm font-semibold ${
                      position === anchor.id
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {anchor.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="block text-xs text-zinc-300">
            Opacity:{" "}
            <span className="font-mono text-white">
              {Math.round(opacity * 100)}%
            </span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-500"
            />
          </label>
          <label className="block text-xs text-zinc-300">
            Rotation:{" "}
            <span className="font-mono text-white">{rotationDeg}°</span>
            <input
              type="range"
              min={-90}
              max={90}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-500"
            />
          </label>

          <div className="space-y-2 text-xs">
            <label className="block text-zinc-300">
              Apply to
              <select
                value={scope}
                onChange={(e) =>
                  setScope(
                    e.target.value as "all" | "odd" | "even" | "first" | "custom"
                  )
                }
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white"
              >
                <option value="all">All pages</option>
                <option value="first">First page only</option>
                <option value="odd">Odd pages</option>
                <option value="even">Even pages</option>
                <option value="custom">Custom range…</option>
              </select>
            </label>
            {scope === "custom" && (
              <input
                type="text"
                value={customExpression}
                onChange={(e) => setCustomExpression(e.target.value)}
                placeholder="e.g. 1-3, 5"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-white"
              />
            )}
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleApply}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Stamp className="h-4 w-4" />
            Apply Watermark
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Watermarked {result.stampedCount} pages (
                {formatDuration(result.durationMs)})
              </div>
              <p className="text-[11px] text-zinc-300">
                {formatBytes(result.blob.size)}
              </p>
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.blob, result.filename)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setResult(null);
              void pdf.clear();
            }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Choose another PDF
          </button>
        </>
      }
    >
      {pdf.loaded && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span className="truncate font-medium text-zinc-200">
              {pdf.loaded.file.name}
            </span>
            <span className="font-mono">
              Showing {previewItems.length} of {pdf.loaded.pageCount} pages
            </span>
          </div>
          <PdfPageGrid doc={pdf.loaded.doc} items={previewItems} />
        </>
      )}
    </PdfShell>
  );
}
