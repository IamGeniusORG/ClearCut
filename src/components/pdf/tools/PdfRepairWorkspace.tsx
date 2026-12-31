"use client";

import { useState } from "react";
import { Wrench } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { formatBytes } from "@/lib/media-utils";
import { repairPdf } from "@/lib/pdf-ops/repair";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfRepairWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    meta: string;
    durationMs: number;
    notes: string[];
  } | null>(null);

  const handleRepair = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = await repairPdf(bytes, password || undefined);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(file.name, "_repaired", "pdf"),
        meta: `${out.pageCount} pages · engine: ${out.engine}`,
        durationMs: performance.now() - started,
        notes: out.messages,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not repair this PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Repair PDF"
      description="Best-effort recovery using qpdf 12.4.2 WASM and pdf-lib to rebuild damaged cross-reference tables and object streams."
      hasFiles={Boolean(file)}
      onFilesSelected={(files) => { setResult(null); setError(null); setFile(files[0]); }}
      processing={processing}
      progressLabel="Rebuilding PDF structure locally…"
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Recovery Options</h2>
            <p className="text-zinc-400">
              Severely truncated or encrypted streams without a password may not be recoverable client-side.
            </p>
            <label className="block text-zinc-300">
              Password (optional, if encrypted)
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank if unprotected"
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={processing || !file}
            onClick={handleRepair}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Wrench className="h-4 w-4" />
            Repair PDF
          </button>
          {result && (
            <PdfResultCard
              blob={result.blob}
              filename={result.filename}
              meta={result.meta}
              durationMs={result.durationMs}
              notes={result.notes}
              buttonLabel="Download PDF"
            />
          )}
          <button
            type="button"
            onClick={() => { setFile(null); setResult(null); setError(null); }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Choose another PDF
          </button>
        </>
      }
    >
      {file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Wrench className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{formatBytes(file.size)}</p>
        </div>
      )}
    </PdfShell>
  );
}
