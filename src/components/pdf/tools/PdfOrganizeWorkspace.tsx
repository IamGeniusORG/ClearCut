"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  LayoutGrid,
  RotateCcw,
} from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import {
  PdfPageGrid,
  type PdfGridPageItem,
} from "@/components/pdf/PdfPageGrid";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import { resetPdfWorker, runOrganizePdf } from "@/lib/pdf-ops/pdf-worker-client";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfOrganizeWorkspace() {
  const pdf = usePdfDocument();
  const [pages, setPages] = useState<PdfGridPageItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    pageCount: number;
    durationMs: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const buildInitialPages = (count: number): PdfGridPageItem[] =>
    Array.from({ length: count }, (_, i) => ({
      uid: `p-${i}-${crypto.randomUUID().slice(0, 6)}`,
      sourceIndex: 0,
      pageIndex: i,
      rotation: 0,
    }));

  const handleSelectFile = async (files: File[]) => {
    setResult(null);
    const state = await pdf.loadFile(files[0]);
    if (state) {
      setPages(buildInitialPages(state.pageCount));
    }
  };

  const handlePasswordSubmit = async (password: string) => {
    const state = await pdf.submitPassword(password);
    if (state) {
      setPages(buildInitialPages(state.pageCount));
    }
  };

  const handleMove = (from: number, to: number) => {
    setResult(null);
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleRotate = (uid: string) => {
    setResult(null);
    setPages((prev) =>
      prev.map((p) =>
        p.uid === uid
          ? { ...p, rotation: (((p.rotation + 90) % 360) as 0 | 90 | 180 | 270) }
          : p
      )
    );
  };

  const handleDuplicate = (uid: string) => {
    setResult(null);
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.uid === uid);
      if (idx === -1) return prev;
      const copy: PdfGridPageItem = {
        ...prev[idx],
        uid: `dup-${crypto.randomUUID().slice(0, 8)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleDelete = (uid: string) => {
    setResult(null);
    setPages((prev) => prev.filter((p) => p.uid !== uid));
  };

  const handleExport = async () => {
    if (!pdf.loaded) return;
    if (pages.length === 0) {
      pdf.setError("Keep at least one page before saving.");
      return;
    }
    pdf.setError(null);
    setProcessing(true);
    setProgressLabel("Rebuilding PDF in worker…");
    setProgressPercent(5);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const out = await runOrganizePdf(
        [pdf.loaded.bytes],
        pages.map((p) => ({
          sourceIndex: p.sourceIndex,
          pageIndex: p.pageIndex,
          rotation: p.rotation,
        })),
        (current, total) => {
          setProgressLabel(`Copying page ${current} of ${total}…`);
          setProgressPercent(Math.round((current / total) * 100));
        },
        controller.signal
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_organized", "pdf"),
        pageCount: out.pageCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        pdf.setError("Export cancelled.");
      } else {
        pdf.setError(
          err instanceof Error ? err.message : "Failed to organize PDF."
        );
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Organize PDF"
      description="Drag or use arrow controls to reorder, rotate, duplicate, or delete pages visually."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={handleSelectFile}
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
      onPasswordSubmit={(pw) => void handlePasswordSubmit(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div>
            <h2 className="text-sm font-bold text-white">Document Summary</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Changes apply non-destructively when you export.
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <dt className="text-zinc-500">Original</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-white">
                {pdf.loaded?.pageCount ?? 0} p
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <dt className="text-zinc-500">Output</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                {pages.length} p
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={processing || pages.length === 0}
            onClick={handleExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <LayoutGrid className="h-4 w-4" />
            Save Organized PDF
          </button>

          <button
            type="button"
            onClick={() => {
              if (pdf.loaded) {
                setResult(null);
                setPages(buildInitialPages(pdf.loaded.pageCount));
              }
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset order
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Ready in {formatDuration(result.durationMs)}
              </div>
              <p className="text-[11px] text-zinc-300">
                {result.pageCount} pages · {formatBytes(result.blob.size)}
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
              setPages([]);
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
            <span className="font-mono">{pages.length} active pages</span>
          </div>
          <PdfPageGrid
            doc={pdf.loaded.doc}
            items={pages}
            reorderable
            showRotate
            showDuplicate
            showDelete
            onMove={handleMove}
            onRotate={handleRotate}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
          />
        </>
      )}
    </PdfShell>
  );
}
