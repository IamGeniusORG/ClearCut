"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  Merge,
  Trash2,
} from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import { getPdfPageCount } from "@/lib/pdf-ops/pdfjs-loader";
import { resetPdfWorker, runMergePdfs } from "@/lib/pdf-ops/pdf-worker-client";
import { buildPdfFilename, bytesToBlob, isEncryptedPdfError } from "@/lib/pdf-ops/utils";

interface MergeItem {
  id: string;
  file: File;
  bytes: Uint8Array;
  pageCount: number;
}

export function PdfMergeWorkspace() {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    pageCount: number;
    durationMs: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const addMoreRef = useRef<HTMLInputElement | null>(null);

  const addFiles = useCallback(async (files: File[]) => {
    setError(null);
    setResult(null);
    const pdfs = files.filter(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
    );
    if (pdfs.length === 0) {
      setError("Please select PDF files only.");
      return;
    }

    const added: MergeItem[] = [];
    for (const file of pdfs) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pageCount = await getPdfPageCount(bytes);
        added.push({
          id: crypto.randomUUID(),
          file,
          bytes,
          pageCount,
        });
      } catch (err) {
        if (isEncryptedPdfError(err)) {
          setError(`"${file.name}" is password-protected and cannot be merged without unlocking it first.`);
        } else {
          setError(`Could not read "${file.name}".`);
        }
      }
    }
    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
    }
  }, []);

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setResult(null);
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setResult(null);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (items.length < 2) {
      setError("Add at least two PDF files to merge.");
      return;
    }
    setError(null);
    setProcessing(true);
    setProgressLabel("Merging PDFs in worker…");
    setProgressPercent(5);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const out = await runMergePdfs(
        items.map((item) => ({ name: item.file.name, bytes: item.bytes })),
        (current, total) => {
          setProgressLabel(`Merging file ${current} of ${total}…`);
          setProgressPercent(Math.round((current / total) * 100));
        },
        controller.signal
      );
      const blob = bytesToBlob(out.bytes, "application/pdf");
      const filename = buildPdfFilename(items[0].file.name, "_merged", "pdf");
      setResult({
        blob,
        filename,
        pageCount: out.pageCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError("Merge cancelled.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to merge PDFs.");
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    resetPdfWorker();
  };

  const totalPages = items.reduce((acc, item) => acc + item.pageCount, 0);
  const totalBytes = items.reduce((acc, item) => acc + item.file.size, 0);

  return (
    <PdfShell
      title="Merge PDF"
      description="Combine multiple PDFs into a single document in custom order."
      multiple
      hasFiles={items.length > 0}
      onFilesSelected={addFiles}
      processing={processing}
      progressLabel={progressLabel}
      progressPercent={progressPercent}
      onCancel={handleCancel}
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div>
            <h2 className="text-sm font-bold text-white">Merge Summary</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Drag files or use the arrow buttons to change their final order.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <dt className="text-zinc-500">Files</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-white">
                {items.length}
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <dt className="text-zinc-500">Total Pages</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-white">
                {totalPages}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <dt className="text-zinc-500">Combined Input Size</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold text-white">
                {formatBytes(totalBytes)}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={processing || items.length < 2}
            onClick={handleMerge}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Merge className="h-4 w-4" />
            Merge {items.length} PDF{items.length === 1 ? "" : "s"}
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Merged in {formatDuration(result.durationMs)}
              </div>
              <p className="truncate font-mono text-[11px] text-zinc-200">
                {result.filename}
              </p>
              <p className="text-[11px] text-zinc-400">
                {result.pageCount} pages · {formatBytes(result.blob.size)}
              </p>
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.blob, result.filename)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setItems([]);
              setResult(null);
              setError(null);
            }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Clear all
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-400">
          Ordered queue ({items.length} file{items.length === 1 ? "" : "s"})
        </p>
        <div className="flex items-center gap-2">
          <input
            ref={addMoreRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void addFiles(Array.from(e.target.files));
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => addMoreRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Add more PDFs
          </button>
        </div>
      </div>

      <ul className="space-y-2.5">
        {items.map((item, idx) => (
          <li
            key={item.id}
            draggable
            onDragStart={() => {
              dragIndexRef.current = idx;
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = dragIndexRef.current;
              dragIndexRef.current = null;
              if (from !== null && from !== idx) moveItem(from, idx);
            }}
            className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 transition hover:border-zinc-700"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 font-mono text-xs font-bold text-emerald-300">
                {idx + 1}
              </span>
              <FileText className="hidden h-4 w-4 shrink-0 text-zinc-500 sm:block" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-zinc-100">
                  {item.file.name}
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  {item.pageCount} page{item.pageCount === 1 ? "" : "s"} ·{" "}
                  {formatBytes(item.file.size)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveItem(idx, idx - 1)}
                aria-label={`Move ${item.file.name} up`}
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => moveItem(idx, idx + 1)}
                aria-label={`Move ${item.file.name} down`}
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </PdfShell>
  );
}
