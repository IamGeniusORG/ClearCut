"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, Hash } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import {
  PdfPageGrid,
  type PdfGridPageItem,
} from "@/components/pdf/PdfPageGrid";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import type {
  PageNumberFont,
  PageNumberPosition,
} from "@/lib/pdf-ops/page-numbers";
import {
  resetPdfWorker,
  runAddPageNumbers,
} from "@/lib/pdf-ops/pdf-worker-client";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

const POSITIONS: Array<{ id: PageNumberPosition; label: string }> = [
  { id: "top-left", label: "TL" },
  { id: "top-center", label: "TC" },
  { id: "top-right", label: "TR" },
  { id: "bottom-left", label: "BL" },
  { id: "bottom-center", label: "BC" },
  { id: "bottom-right", label: "BR" },
];

const FORMAT_PRESETS = [
  { label: "1", value: "{n}" },
  { label: "Page 1", value: "Page {n}" },
  { label: "1 / N", value: "{n} / {total}" },
  { label: "Page 1 of N", value: "Page {n} of {total}" },
];

export function PdfPageNumbersWorkspace() {
  const pdf = usePdfDocument();
  const [position, setPosition] = useState<PageNumberPosition>("bottom-center");
  const [format, setFormat] = useState("Page {n} of {total}");
  const [startNumber, setStartNumber] = useState(1);
  const [firstPageToNumber, setFirstPageToNumber] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [marginPt, setMarginPt] = useState(24);
  const [colorHex, setColorHex] = useState("#18181b");
  const [opacity, setOpacity] = useState(0.85);
  const [fontFamily, setFontFamily] = useState<PageNumberFont>("helvetica");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    stampedCount: number;
    durationMs: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const previewItems = useMemo<PdfGridPageItem[]>(() => {
    if (!pdf.loaded) return [];
    return Array.from({ length: Math.min(pdf.loaded.pageCount, 8) }, (_, i) => ({
      uid: `p-${i}`,
      sourceIndex: 0,
      pageIndex: i,
      rotation: 0,
    }));
  }, [pdf.loaded]);

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setResult(null);
    setProcessing(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const out = await runAddPageNumbers(
        pdf.loaded.bytes,
        {
          position,
          format,
          startNumber,
          firstPageToNumber,
          fontSize,
          marginPt,
          colorHex,
          opacity,
          fontFamily,
        },
        controller.signal
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_numbered", "pdf"),
        stampedCount: out.stampedCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(
        err instanceof Error ? err.message : "Failed to add page numbers."
      );
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  const samplePreview = format
    .replaceAll("{n}", String(startNumber))
    .replaceAll(
      "{total}",
      String(
        Math.max(
          1,
          (pdf.loaded?.pageCount ?? 10) - firstPageToNumber + startNumber
        )
      )
    )
    .replaceAll("{page}", String(firstPageToNumber))
    .replaceAll("{pages}", String(pdf.loaded?.pageCount ?? 10));

  return (
    <PdfShell
      title="Page numbers"
      description="Stamp customizable page numbering positions, templates, fonts, and margins onto any PDF."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => {
        setResult(null);
        void pdf.loadFile(files[0]);
      }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : "Adding page numbers…"}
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
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white">Position</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setPosition(pos.id)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    position === pos.id
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-white">Format</h2>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setFormat(preset.value)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    format === preset.value
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-400"
            />
            <p className="text-[11px] text-zinc-400">
              Preview: <span className="font-mono text-emerald-300">{samplePreview}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="text-zinc-300">
              Start #
              <input
                type="number"
                min={0}
                value={startNumber}
                onChange={(e) =>
                  setStartNumber(Number.parseInt(e.target.value || "1", 10))
                }
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-white"
              />
            </label>
            <label className="text-zinc-300">
              From page
              <input
                type="number"
                min={1}
                max={pdf.loaded?.pageCount ?? 1}
                value={firstPageToNumber}
                onChange={(e) =>
                  setFirstPageToNumber(
                    Math.max(1, Number.parseInt(e.target.value || "1", 10))
                  )
                }
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-white"
              />
            </label>
            <label className="text-zinc-300">
              Font
              <select
                value={fontFamily}
                onChange={(e) =>
                  setFontFamily(e.target.value as PageNumberFont)
                }
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-white"
              >
                <option value="helvetica">Helvetica</option>
                <option value="times">Times</option>
                <option value="courier">Courier</option>
              </select>
            </label>
            <label className="text-zinc-300">
              Color
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="mt-1 h-[34px] w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-0.5"
              />
            </label>
          </div>

          <label className="block text-xs text-zinc-300">
            Font size: <span className="font-mono text-white">{fontSize} pt</span>
            <input
              type="range"
              min={8}
              max={36}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-500"
            />
          </label>
          <label className="block text-xs text-zinc-300">
            Margin: <span className="font-mono text-white">{marginPt} pt</span>
            <input
              type="range"
              min={10}
              max={72}
              value={marginPt}
              onChange={(e) => setMarginPt(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-500"
            />
          </label>
          <label className="block text-xs text-zinc-300">
            Opacity:{" "}
            <span className="font-mono text-white">
              {Math.round(opacity * 100)}%
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-500"
            />
          </label>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleApply}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Hash className="h-4 w-4" />
            Add Page Numbers
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Stamped {result.stampedCount} pages (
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
