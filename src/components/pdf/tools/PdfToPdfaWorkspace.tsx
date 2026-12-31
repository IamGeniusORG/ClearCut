"use client";

import { useState } from "react";
import { Archive } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { formatBytes } from "@/lib/media-utils";
import { convertToPdfaBestEffort } from "@/lib/pdf-ops/pdf-to-pdfa";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfToPdfaWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [part, setPart] = useState<"2B" | "1B" | "3B">("2B");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number; notes: string[] } | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = await convertToPdfaBestEffort(bytes, { title, author, part });
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(file.name, "_pdfa", "pdf"),
        meta: `${out.pageCount} pages · PDF/A-${part} prep`,
        durationMs: performance.now() - started,
        notes: out.notes,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="PDF to PDF/A"
      description="Prepare PDFs for archival preservation with standardized metadata, catalog dates, and qpdf linearization."
      badge="BEST-EFFORT"
      hasFiles={Boolean(file)}
      onFilesSelected={(files) => { setResult(null); setError(null); setFile(files[0]); }}
      processing={processing}
      progressLabel="Preparing archival PDF…"
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-1.5">
              {(["1B", "2B", "3B"] as const).map((p) => (
                <button key={p} type="button" onClick={() => setPart(p)} className={`rounded-lg border py-2 font-mono font-semibold ${part === p ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-800 bg-zinc-950 text-zinc-300"}`}>
                  {p}
                </button>
              ))}
            </div>
            <label className="block text-zinc-300">
              Archive Title (optional)
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
            </label>
            <label className="block text-zinc-300">
              Author (optional)
              <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
            </label>
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
              Strict ISO 19005 conformance (ICC profiles + font embedding validation) requires Ghostscript/veraPDF externally.
            </p>
          </div>
          <button type="button" disabled={processing || !file} onClick={() => void handleConvert()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Archive className="h-4 w-4" />
            Prepare PDF/A
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} notes={result.notes} buttonLabel="Download PDF" />}
          <button type="button" onClick={() => { setFile(null); setResult(null); setError(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Archive className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{formatBytes(file.size)}</p>
        </div>
      )}
    </PdfShell>
  );
}
