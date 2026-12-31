"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, CheckCircle2, Download, FileImage } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import { renderPdfPagesToImages } from "@/lib/pdf-ops/pdf-to-jpg";
import { buildPdfFilename, createPdfZip } from "@/lib/pdf-ops/utils";

interface RenderedResult {
  pageNumber: number;
  filename: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

const DPI_OPTIONS = [72, 120, 150, 200, 300] as const;

export function PdfToJpgWorkspace() {
  const pdf = usePdfDocument();
  const [format, setFormat] = useState<"image/jpeg" | "image/png">("image/jpeg");
  const [dpi, setDpi] = useState<(typeof DPI_OPTIONS)[number]>(150);
  const [quality, setQuality] = useState(0.9);
  const [pageRange, setPageRange] = useState("");
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [results, setResults] = useState<RenderedResult[]>([]);
  const [durationMs, setDurationMs] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<RenderedResult[]>([]);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  const clearResults = () => {
    for (const r of resultsRef.current) URL.revokeObjectURL(r.url);
    setResults([]);
  };

  useEffect(() => {
    return () => {
      for (const r of resultsRef.current) URL.revokeObjectURL(r.url);
    };
  }, []);

  const handleConvert = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    clearResults();
    setProcessing(true);
    setProgressLabel("Rendering PDF pages…");
    setProgressPercent(5);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const rendered = await renderPdfPagesToImages(
        pdf.loaded.bytes,
        {
          format,
          dpi,
          quality,
          pageRange: pageRange.trim() || undefined,
          sourceName: pdf.loaded.file.name,
          password: pdf.loaded.password,
        },
        (current, total) => {
          setProgressLabel(`Rendered page ${current} of ${total}…`);
          setProgressPercent(Math.round((current / total) * 100));
        },
        controller.signal
      );
      setResults(
        rendered.map((item) => ({
          ...item,
          url: URL.createObjectURL(item.blob),
        }))
      );
      setDurationMs(performance.now() - started);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        pdf.setError("Conversion cancelled.");
      } else {
        pdf.setError(
          err instanceof Error ? err.message : "Failed to render PDF pages."
        );
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!pdf.loaded || results.length === 0) return;
    const zipBlob = await createPdfZip(
      results.map((r) => ({ filename: r.filename, blob: r.blob }))
    );
    triggerBlobDownload(
      zipBlob,
      buildPdfFilename(pdf.loaded.file.name, "_pages", "zip")
    );
  };

  return (
    <PdfShell
      title="PDF to JPG"
      description="Render PDF pages to crisp JPG or PNG images at your chosen DPI and download individually or as a ZIP."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => {
        clearResults();
        void pdf.loadFile(files[0]);
      }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : progressLabel}
      progressPercent={progressPercent}
      onCancel={() => abortRef.current?.abort()}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Export Settings</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "image/jpeg", label: "JPG" },
                  { id: "image/png", label: "PNG" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`rounded-lg border py-2 font-semibold ${
                    format === opt.id
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <p className="mb-1.5 text-zinc-300">Resolution (DPI)</p>
              <div className="grid grid-cols-5 gap-1">
                {DPI_OPTIONS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDpi(val)}
                    className={`rounded-lg border py-1.5 font-mono text-[11px] font-semibold ${
                      dpi === val
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-zinc-800 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">
                Clamped at 4096 px longest side for mobile memory safety.
              </p>
            </div>

            {format === "image/jpeg" && (
              <label className="block text-zinc-300">
                JPG Quality:{" "}
                <span className="font-mono text-white">
                  {Math.round(quality * 100)}%
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-1 w-full accent-emerald-500"
                />
              </label>
            )}

            <label className="block text-zinc-300">
              Page range (optional)
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder={`All pages (1-${pdf.loaded?.pageCount ?? 1})`}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-400"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleConvert}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <FileImage className="h-4 w-4" />
            Render Pages
          </button>

          {results.length > 0 && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {results.length} image{results.length === 1 ? "" : "s"} in{" "}
                {formatDuration(durationMs)}
              </div>
              <button
                type="button"
                onClick={handleDownloadZip}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Archive className="h-3.5 w-3.5" />
                Download All (ZIP)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              clearResults();
              void pdf.clear();
            }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Choose another PDF
          </button>
        </>
      }
    >
      {pdf.loaded && results.length === 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <FileImage className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">
            {pdf.loaded.file.name}
          </p>
          <p className="mt-1 font-mono text-xs text-zinc-400">
            {pdf.loaded.pageCount} page{pdf.loaded.pageCount === 1 ? "" : "s"} ·{" "}
            {formatBytes(pdf.loaded.file.size)}
          </p>
          <p className="mt-3 text-xs text-zinc-400">
            Pick your format and DPI, then click{" "}
            <span className="text-emerald-300">Render Pages</span>.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {results.map((item) => (
            <div
              key={item.filename}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60"
            >
              <div className="flex aspect-[3/4] items-center justify-center bg-zinc-950 p-2">
                <img
                  src={item.url}
                  alt={`Page ${item.pageNumber}`}
                  className="max-h-full max-w-full rounded bg-white object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 px-2.5 py-2 text-[11px]">
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-zinc-200">
                    P.{item.pageNumber}
                  </p>
                  <p className="text-zinc-500">
                    {item.width}×{item.height} · {formatBytes(item.blob.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => triggerBlobDownload(item.blob, item.filename)}
                  aria-label={`Download ${item.filename}`}
                  className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PdfShell>
  );
}
