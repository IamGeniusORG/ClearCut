"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ShieldAlert, Trash2 } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { renderPdfPageToCanvas } from "@/lib/pdf-ops/pdfjs-loader";
import { redactPdf, type PdfRedactionBox } from "@/lib/pdf-ops/redact";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfRedactWorkspace() {
  const pdf = usePdfDocument();
  const [pageNum, setPageNum] = useState(1);
  const [boxes, setBoxes] = useState<PdfRedactionBox[]>([]);
  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const doc = pdf.loaded?.doc;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    let active = true;
    doc.getPage(pageNum).then(async (page) => {
      if (!active) { page.cleanup(); return; }
      const vp = page.getViewport({ scale: 1 });
      await renderPdfPageToCanvas(page, canvas, Math.min(1.5, 700 / Math.max(vp.width, 1)));
      page.cleanup();
    }).catch(() => {});
    return () => { active = false; };
  }, [pdf.loaded?.doc, pageNum]);

  const norm = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = norm(e);
    startRef.current = pt;
    setDraft({ x: pt.x, y: pt.y, w: 0, h: 0 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = startRef.current;
    if (!s) return;
    const pt = norm(e);
    setDraft({
      x: Math.min(s.x, pt.x),
      y: Math.min(s.y, pt.y),
      w: Math.abs(pt.x - s.x),
      h: Math.abs(pt.y - s.y),
    });
  };

  const onUp = () => {
    if (draft && draft.w > 0.01 && draft.h > 0.01) {
      setBoxes((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          pageNumber: pageNum,
          xPct: draft.x,
          yPct: draft.y,
          widthPct: draft.w,
          heightPct: draft.h,
          colorHex: "#000000",
        },
      ]);
      setResult(null);
    }
    startRef.current = null;
    setDraft(null);
  };

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await redactPdf(
        pdf.loaded.bytes,
        boxes,
        pdf.loaded.password,
        150,
        (label, pct) => {
          setProgressLabel(label);
          setProgressPercent(pct);
        }
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_redacted", "pdf"),
        meta: `Permanently flattened page(s): ${out.redactedPages.join(", ")}`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to redact PDF.");
    } finally {
      setProcessing(false);
    }
  };

  const pageBoxes = boxes.filter((b) => b.pageNumber === pageNum);

  return (
    <PdfShell
      title="Redact PDF"
      description="Permanently scrub sensitive areas by flattening redacted pages to opaque rasters so underlying text cannot be copied back out."
      badge="TRUE REDACT"
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); setBoxes([]); setPageNum(1); void pdf.loadFile(files[0]); }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : progressLabel}
      progressPercent={progressPercent}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-white">Redaction Boxes ({boxes.length})</h2>
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
              Drag rectangles over sensitive text on any page. Redacted pages are permanently rasterized and document metadata is cleared.
            </p>
            <ul className="max-h-48 space-y-1.5 overflow-y-auto">
              {boxes.map((b, i) => (
                <li key={b.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
                  <span className="font-mono text-zinc-300">Box {i + 1} · P.{b.pageNumber}</span>
                  <button type="button" onClick={() => setBoxes((prev) => prev.filter((x) => x.id !== b.id))} className="text-zinc-500 hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <button type="button" disabled={processing || boxes.length === 0} onClick={handleApply} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <ShieldAlert className="h-4 w-4" />
            Permanently Redact
          </button>

          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download Redacted PDF" />}
          <button type="button" onClick={() => { setResult(null); setBoxes([]); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="truncate font-medium text-zinc-200">{pdf.loaded.file.name} — drag to draw blackout box</span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={pageNum <= 1} onClick={() => setPageNum((p) => p - 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="font-mono">{pageNum} / {pdf.loaded.pageCount}</span>
              <button type="button" disabled={pageNum >= pdf.loaded.pageCount} onClick={() => setPageNum((p) => p + 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="flex justify-center rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="relative inline-block cursor-crosshair touch-none overflow-hidden rounded shadow-xl" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
              <canvas ref={canvasRef} className="pointer-events-none block max-h-[68vh] w-auto max-w-full bg-white" />
              {pageBoxes.map((b) => (
                <div key={b.id} className="pointer-events-none absolute bg-black" style={{ left: `${b.xPct * 100}%`, top: `${b.yPct * 100}%`, width: `${b.widthPct * 100}%`, height: `${b.heightPct * 100}%` }} />
              ))}
              {draft && (
                <div className="pointer-events-none absolute border border-rose-400 bg-black/70" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }} />
              )}
            </div>
          </div>
        </div>
      )}
    </PdfShell>
  );
}
