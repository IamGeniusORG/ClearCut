"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { formatBytes } from "@/lib/media-utils";
import { docxToPdfBytes } from "@/lib/pdf-ops/office-import";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfWordToPdfWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await docxToPdfBytes(file);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(file.name, "", "pdf"),
        meta: `${out.pageCount} page(s)`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not convert DOCX.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Word to PDF"
      description="Convert .docx documents to clean paginated PDFs locally using Mammoth + pdf-lib."
      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      acceptedLabel="DOCX"
      hasFiles={Boolean(file)}
      onFilesSelected={(files) => { setResult(null); setError(null); setFile(files[0]); }}
      processing={processing}
      progressLabel="Converting DOCX locally…"
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <p className="text-xs text-zinc-400">
            Local text-layout converter. Complex tables, custom fonts, or embedded Word charts require LibreOffice server rendering for 1:1 fidelity.
          </p>
          <button type="button" disabled={processing || !file} onClick={() => void handleConvert()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <FileText className="h-4 w-4" />
            Convert to PDF
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download PDF" />}
          <button type="button" onClick={() => { setFile(null); setResult(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another file</button>
        </>
      }
    >
      {file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{formatBytes(file.size)}</p>
        </div>
      )}
    </PdfShell>
  );
}
