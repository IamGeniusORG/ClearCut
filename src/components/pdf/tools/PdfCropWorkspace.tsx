"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crop } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { cropPdf } from "@/lib/pdf-ops/crop";
import { renderPdfPageToCanvas } from "@/lib/pdf-ops/pdfjs-loader";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfCropWorkspace() {
  const pdf = usePdfDocument();
  const [pageNum, setPageNum] = useState(1);
  const [topPt, setTopPt] = useState(24);
  const [rightPt, setRightPt] = useState(24);
  const [bottomPt, setBottomPt] = useState(24);
  const [leftPt, setLeftPt] = useState(24);
  const [scope, setScope] = useState<"all" | "odd" | "even" | "custom">("all");
  const [customExpr, setCustomExpr] = useState("1");
  const [pageSizePt, setPageSizePt] = useState<{ w: number; h: number }>({ w: 595, h: 842 });
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const doc = pdf.loaded?.doc;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    let active = true;
    doc.getPage(pageNum).then(async (page) => {
      if (!active) { page.cleanup(); return; }
      const vp = page.getViewport({ scale: 1 });
      setPageSizePt({ w: vp.width, h: vp.height });
      await renderPdfPageToCanvas(page, canvas, Math.min(1.5, 640 / Math.max(vp.width, 1)));
      page.cleanup();
    }).catch(() => {});
    return () => { active = false; };
  }, [pdf.loaded?.doc, pageNum]);

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await cropPdf(pdf.loaded.bytes, {
        margins: { topPt, rightPt, bottomPt, leftPt },
        scope,
        customExpression: customExpr,
      });
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_cropped", "pdf"),
        meta: `Cropped ${out.croppedCount} page${out.croppedCount === 1 ? "" : "s"}`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to crop PDF.");
    } finally {
      setProcessing(false);
    }
  };

  const tPct = Math.min(45, (topPt / Math.max(pageSizePt.h, 1)) * 100);
  const bPct = Math.min(45, (bottomPt / Math.max(pageSizePt.h, 1)) * 100);
  const lPct = Math.min(45, (leftPt / Math.max(pageSizePt.w, 1)) * 100);
  const rPct = Math.min(45, (rightPt / Math.max(pageSizePt.w, 1)) * 100);

  return (
    <PdfShell
      title="Crop PDF"
      description="Trim PDF page margins cleanly across all, odd, even, or selected pages with live crop-box preview."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); setPageNum(1); void pdf.loadFile(files[0]); }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : "Cropping PDF…"}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Trim Margins (pt)</h2>
            {(
              [
                ["Top", topPt, setTopPt],
                ["Right", rightPt, setRightPt],
                ["Bottom", bottomPt, setBottomPt],
                ["Left", leftPt, setLeftPt],
              ] as const
            ).map(([label, val, setter]) => (
              <label key={label} className="block text-zinc-300">
                {label}: <span className="font-mono text-white">{val} pt</span>
                <input
                  type="range"
                  min={0}
                  max={220}
                  value={val}
                  onChange={(e) => setter(Number(e.target.value))}
                  className="mt-1 w-full accent-emerald-500"
                />
              </label>
            ))}

            <label className="block text-zinc-300">
              Apply to
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as "all" | "odd" | "even" | "custom")}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white"
              >
                <option value="all">All pages</option>
                <option value="odd">Odd pages</option>
                <option value="even">Even pages</option>
                <option value="custom">Custom range…</option>
              </select>
            </label>
            {scope === "custom" && (
              <input
                type="text"
                value={customExpr}
                onChange={(e) => setCustomExpr(e.target.value)}
                placeholder="e.g. 1-3, 5"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-white"
              />
            )}
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleApply}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Crop className="h-4 w-4" />
            Apply Crop
          </button>

          {result && (
            <PdfResultCard
              blob={result.blob}
              filename={result.filename}
              meta={result.meta}
              durationMs={result.durationMs}
              buttonLabel="Download PDF"
            />
          )}

          <button
            type="button"
            onClick={() => { setResult(null); void pdf.clear(); }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Choose another PDF
          </button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="truncate font-medium text-zinc-200">{pdf.loaded.file.name}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={pageNum <= 1} onClick={() => setPageNum((p) => p - 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="font-mono">{pageNum} / {pdf.loaded.pageCount}</span>
              <button type="button" disabled={pageNum >= pdf.loaded.pageCount} onClick={() => setPageNum((p) => p + 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="flex justify-center rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="relative inline-block overflow-hidden rounded shadow-xl">
              <canvas ref={canvasRef} className="block max-h-[68vh] w-auto max-w-full bg-white" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute border-2 border-dashed border-emerald-400 bg-emerald-500/10"
                style={{ top: `${tPct}%`, right: `${rPct}%`, bottom: `${bPct}%`, left: `${lPct}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </PdfShell>
  );
}
