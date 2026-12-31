"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, GitCompare } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { openPdfDocument, renderPdfPageToCanvas } from "@/lib/pdf-ops/pdfjs-loader";
import { extractPdfTextPages, type ExtractedPageText } from "@/lib/pdf-ops/text-extract";

interface LoadedPairData {
  bytesA: Uint8Array;
  bytesB: Uint8Array;
  countA: number;
  countB: number;
  txtA: ExtractedPageText[];
  txtB: ExtractedPageText[];
}

export function PdfCompareWorkspace() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [counts, setCounts] = useState<{ a: number; b: number }>({ a: 0, b: 0 });
  const [diffSummary, setDiffSummary] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [pairVersion, setPairVersion] = useState(0);
  const pairRef = useRef<LoadedPairData | null>(null);
  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);

  const handleFiles = (files: File[]) => {
    setError(null);
    if (files.length >= 2) {
      setFileA(files[0]);
      setFileB(files[1]);
      setPageNum(1);
    } else if (!fileA) {
      setFileA(files[0]);
    } else {
      setFileB(files[0]);
      setPageNum(1);
    }
  };

  // Extract text & page counts sequentially so pdfjs-dist v5's static PagesMapper never collides across open docs.
  useEffect(() => {
    if (!fileA || !fileB) return;
    let active = true;

    const loadPair = async () => {
      try {
        const [bufA, bufB] = await Promise.all([
          fileA.arrayBuffer(),
          fileB.arrayBuffer(),
        ]);
        if (!active) return;
        setProcessing(true);
        setError(null);

        const bytesA = new Uint8Array(bufA);
        const bytesB = new Uint8Array(bufB);
        const txtA = await extractPdfTextPages(bytesA);
        const txtB = await extractPdfTextPages(bytesB);

        if (!active) return;

        pairRef.current = {
          bytesA,
          bytesB,
          countA: txtA.length,
          countB: txtB.length,
          txtA,
          txtB,
        };
        setCounts({ a: txtA.length, b: txtB.length });
        setPairVersion((v) => v + 1);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not compare PDFs.");
      } finally {
        if (active) setProcessing(false);
      }
    };

    void loadPair();
    return () => {
      active = false;
    };
  }, [fileA, fileB]);

  // Render A then B sequentially (one open PDFDocumentProxy at a time for pdfjs-dist v5 safety)
  useEffect(() => {
    const pair = pairRef.current;
    if (!pair) return;
    let active = true;

    const renderSingle = async (
      bytes: Uint8Array,
      totalPages: number,
      canvas: HTMLCanvasElement | null
    ) => {
      if (!canvas) return;
      if (pageNum > totalPages) {
        canvas.width = 0;
        canvas.height = 0;
        return;
      }
      const opened = await openPdfDocument(bytes);
      try {
        if (!active) return;
        const page = await opened.doc.getPage(pageNum);
        try {
          if (!active) return;
          const vp = page.getViewport({ scale: 1 });
          await renderPdfPageToCanvas(
            page,
            canvas,
            Math.min(1.4, 520 / Math.max(vp.width, 1))
          );
        } finally {
          page.cleanup();
        }
      } finally {
        await opened.destroy();
      }
    };

    const render = async () => {
      try {
        await renderSingle(pair.bytesA, pair.countA, canvasARef.current);
        if (!active) return;
        await renderSingle(pair.bytesB, pair.countB, canvasBRef.current);
        if (!active) return;

        const linesA = new Set((pair.txtA[pageNum - 1]?.plainText ?? "").split("\n").filter(Boolean));
        const linesB = new Set((pair.txtB[pageNum - 1]?.plainText ?? "").split("\n").filter(Boolean));
        const diffs: string[] = [];
        linesA.forEach((l) => { if (!linesB.has(l)) diffs.push(`- ${l}`); });
        linesB.forEach((l) => { if (!linesA.has(l)) diffs.push(`+ ${l}`); });
        setDiffSummary(diffs.length > 0 ? diffs : ["No extracted text differences on this page."]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not render page.");
      }
    };

    void render();
    return () => { active = false; };
  }, [pageNum, pairVersion]);

  const maxPages = Math.max(counts.a, counts.b);
  const hasPageA = counts.a > 0 && pageNum <= counts.a;
  const hasPageB = counts.b > 0 && pageNum <= counts.b;

  const handleReset = () => {
    pairRef.current = null;
    setFileA(null);
    setFileB(null);
    setCounts({ a: 0, b: 0 });
    setPageNum(1);
    setDiffSummary([]);
  };

  return (
    <PdfShell
      title="Compare PDF"
      description="Inspect two PDF versions side by side with page-level extracted text diffs locally."
      multiple
      hasFiles={Boolean(fileA && fileB)}
      onFilesSelected={handleFiles}
      processing={processing}
      progressLabel="Comparing PDFs locally…"
      error={error}
      onDismissError={() => setError(null)}
      emptyTopSlot={
        fileA && !fileB ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            First PDF loaded: <span className="font-mono">{fileA.name}</span> — now drop or select the second PDF to compare.
          </div>
        ) : null
      }
    >
      {fileA && fileB && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <GitCompare className="h-4 w-4 text-emerald-400" />
              Comparing <span className="font-mono text-zinc-400">{fileA.name}</span> vs{" "}
              <span className="font-mono text-zinc-400">{fileB.name}</span>
            </span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={pageNum <= 1} onClick={() => setPageNum((p) => p - 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="font-mono">Page {pageNum} / {Math.max(1, maxPages)}</span>
              <button type="button" disabled={pageNum >= maxPages} onClick={() => setPageNum((p) => p + 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={handleReset} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs hover:bg-zinc-800">Reset</button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3">
              <p className="mb-2 truncate font-mono text-[11px] text-zinc-400">Original: {fileA.name}</p>
              <canvas ref={canvasARef} className={hasPageA ? "mx-auto block max-h-[60vh] w-auto max-w-full rounded bg-white" : "hidden"} />
              {!hasPageA && counts.a > 0 && (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 text-xs text-zinc-500">
                  No page {pageNum} in this document ({counts.a} total)
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3">
              <p className="mb-2 truncate font-mono text-[11px] text-zinc-400">Revised: {fileB.name}</p>
              <canvas ref={canvasBRef} className={hasPageB ? "mx-auto block max-h-[60vh] w-auto max-w-full rounded bg-white" : "hidden"} />
              {!hasPageB && counts.b > 0 && (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 text-xs text-zinc-500">
                  No page {pageNum} in this document ({counts.b} total)
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-400">Extracted Text Diff (Page {pageNum})</h2>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-zinc-950 p-3 font-mono text-xs text-zinc-200">
              {diffSummary.map((line, i) => (
                <div key={i} className={line.startsWith("+ ") ? "text-emerald-300" : line.startsWith("- ") ? "text-rose-300" : "text-zinc-400"}>
                  {line}
                </div>
              ))}
            </pre>
          </div>
        </div>
      )}
    </PdfShell>
  );
}
