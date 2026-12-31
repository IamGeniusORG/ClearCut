"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, RotateCw } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import {
  PdfPageGrid,
  type PdfGridPageItem,
} from "@/components/pdf/PdfPageGrid";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import { resetPdfWorker, runRotatePdf } from "@/lib/pdf-ops/pdf-worker-client";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfRotateWorkspace() {
  const pdf = usePdfDocument();
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [scope, setScope] = useState<"all" | "odd" | "even" | "custom">("all");
  const [selectedPages, setSelectedPages] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    rotatedCount: number;
    durationMs: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const items = useMemo<PdfGridPageItem[]>(() => {
    if (!pdf.loaded) return [];
    return Array.from({ length: pdf.loaded.pageCount }, (_, i) => {
      const uid = `p-${i}`;
      const applies =
        scope === "all" ||
        (scope === "odd" && (i + 1) % 2 === 1) ||
        (scope === "even" && (i + 1) % 2 === 0) ||
        (scope === "custom" && selectedPages.has(uid));
      return {
        uid,
        sourceIndex: 0,
        pageIndex: i,
        rotation: applies ? angle : 0,
      };
    });
  }, [angle, pdf.loaded, scope, selectedPages]);

  const toggleSelect = (uid: string) => {
    setScope("custom");
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    const customExpression = Array.from(selectedPages)
      .map((uid) => Number.parseInt(uid.replace("p-", ""), 10) + 1)
      .sort((a, b) => a - b)
      .join(",");

    if (scope === "custom" && !customExpression) {
      pdf.setError("Select at least one page thumbnail to rotate.");
      return;
    }

    setProcessing(true);
    setResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const out = await runRotatePdf(
        pdf.loaded.bytes,
        {
          angle,
          scope,
          customExpression,
        },
        controller.signal
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_rotated", "pdf"),
        rotatedCount: out.rotatedCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(
        err instanceof Error ? err.message : "Failed to rotate PDF."
      );
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Rotate PDF"
      description="Rotate all, odd, even, or selected PDF pages by 90°, 180°, or 270° with live thumbnail preview."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => {
        setResult(null);
        setSelectedPages(new Set());
        void pdf.loadFile(files[0]);
      }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : "Rotating PDF in worker…"}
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
            <h2 className="text-sm font-bold text-white">Rotation Angle</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 90, label: "90° CW" },
                  { value: 180, label: "180°" },
                  { value: 270, label: "90° CCW" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAngle(opt.value)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    angle === opt.value
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white">Pages</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "all", label: "All pages" },
                  { id: "odd", label: "Odd pages" },
                  { id: "even", label: "Even pages" },
                  { id: "custom", label: "Selected" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    scope === opt.id
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {scope === "custom" && (
              <p className="text-[11px] text-zinc-400">
                Click thumbnails to toggle ({selectedPages.size} selected).
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleApply}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <RotateCw className="h-4 w-4" />
            Save Rotated PDF
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Rotated {result.rotatedCount} page
                {result.rotatedCount === 1 ? "" : "s"} (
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
              setSelectedPages(new Set());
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
          <p className="text-xs text-zinc-400">
            Click any page to switch to <span className="text-zinc-200">Selected</span> mode.
          </p>
          <PdfPageGrid
            doc={pdf.loaded.doc}
            items={items}
            selectable
            selectedIds={
              scope === "custom"
                ? selectedPages
                : new Set(items.filter((i) => i.rotation !== 0).map((i) => i.uid))
            }
            onSelectToggle={toggleSelect}
          />
        </>
      )}
    </PdfShell>
  );
}
