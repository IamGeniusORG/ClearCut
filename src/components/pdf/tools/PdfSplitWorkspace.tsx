"use client";

import { useMemo, useRef, useState } from "react";
import { Archive, CheckCircle2, Download, Scissors } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import {
  PdfPageGrid,
  type PdfGridPageItem,
} from "@/components/pdf/PdfPageGrid";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import { resetPdfWorker, runSplitPdf } from "@/lib/pdf-ops/pdf-worker-client";
import {
  buildPdfFilename,
  bytesToBlob,
  createPdfZip,
} from "@/lib/pdf-ops/utils";

interface SplitResultItem {
  filename: string;
  blob: Blob;
  pageCount: number;
  label: string;
}

export function PdfSplitWorkspace() {
  const pdf = usePdfDocument();
  const [mode, setMode] = useState<"ranges" | "fixed" | "extract-all">("ranges");
  const [expression, setExpression] = useState("1-2");
  const [mergeRanges, setMergeRanges] = useState(false);
  const [fixedSize, setFixedSize] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [results, setResults] = useState<SplitResultItem[]>([]);
  const [durationMs, setDurationMs] = useState<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  const gridItems = useMemo<PdfGridPageItem[]>(() => {
    if (!pdf.loaded) return [];
    return Array.from({ length: pdf.loaded.pageCount }, (_, i) => ({
      uid: `p-${i}`,
      sourceIndex: 0,
      pageIndex: i,
      rotation: 0,
    }));
  }, [pdf.loaded]);

  const handleSplit = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setResults([]);
    setProcessing(true);
    setProgressLabel("Splitting PDF in worker…");
    setProgressPercent(10);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const parts = await runSplitPdf(
        pdf.loaded.bytes,
        {
          mode,
          expression,
          fixedChunkSize: fixedSize,
          mergeRanges,
          sourceName: pdf.loaded.file.name,
        },
        (current, total) => {
          setProgressLabel(`Creating part ${current} of ${total}…`);
          setProgressPercent(Math.round((current / total) * 100));
        },
        controller.signal
      );
      setResults(
        parts.map((part) => ({
          filename: part.filename,
          blob: bytesToBlob(part.bytes, "application/pdf"),
          pageCount: part.pageCount,
          label: part.label,
        }))
      );
      setDurationMs(performance.now() - started);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        pdf.setError("Split cancelled.");
      } else {
        pdf.setError(
          err instanceof Error ? err.message : "Failed to split PDF."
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
      buildPdfFilename(pdf.loaded.file.name, "_split", "zip")
    );
  };

  return (
    <PdfShell
      title="Split PDF"
      description="Extract page ranges, split by fixed intervals, or save every page as its own PDF."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => {
        setResults([]);
        void pdf.loadFile(files[0]);
      }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : progressLabel}
      progressPercent={progressPercent}
      onCancel={() => {
        abortRef.current?.abort();
        resetPdfWorker();
      }}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={pdf.submitPassword}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white">Split Mode</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "ranges", label: "Ranges" },
                  { id: "fixed", label: "Fixed" },
                  { id: "extract-all", label: "All Pages" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    mode === opt.id
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {mode === "ranges" && (
              <div className="space-y-2.5">
                <label className="block text-xs text-zinc-300">
                  Page ranges (1–{pdf.loaded?.pageCount ?? 1})
                  <input
                    type="text"
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder="e.g. 1-3, 5, 8-10"
                    className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-400"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={mergeRanges}
                    onChange={(e) => setMergeRanges(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Merge all ranges into one PDF
                </label>
              </div>
            )}

            {mode === "fixed" && (
              <label className="block text-xs text-zinc-300">
                Pages per output PDF
                <input
                  type="number"
                  min={1}
                  max={pdf.loaded?.pageCount ?? 1}
                  value={fixedSize}
                  onChange={(e) =>
                    setFixedSize(Math.max(1, Number.parseInt(e.target.value || "1", 10)))
                  }
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-400"
                />
              </label>
            )}

            {mode === "extract-all" && (
              <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-400">
                Creates {pdf.loaded?.pageCount ?? 0} individual single-page PDFs
                ready to download as one ZIP.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleSplit}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Scissors className="h-4 w-4" />
            Split PDF
          </button>

          {results.length > 0 && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {results.length} file{results.length === 1 ? "" : "s"} ready (
                {formatDuration(durationMs)})
              </div>

              {results.length > 1 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Download All (ZIP)
                </button>
              )}

              <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {results.map((part) => (
                  <li
                    key={part.filename}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-zinc-200">
                        {part.label}
                      </p>
                      <p className="text-zinc-500">
                        {part.pageCount}p · {formatBytes(part.blob.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(part.blob, part.filename)}
                      aria-label={`Download ${part.filename}`}
                      className="rounded-md bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setResults([]);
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
              {pdf.loaded.pageCount} pages · {formatBytes(pdf.loaded.file.size)}
            </span>
          </div>
          <PdfPageGrid doc={pdf.loaded.doc} items={gridItems} />
        </>
      )}
    </PdfShell>
  );
}
