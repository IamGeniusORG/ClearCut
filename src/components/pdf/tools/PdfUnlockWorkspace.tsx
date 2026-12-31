"use client";

import { useState } from "react";
import { Unlock } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { formatBytes } from "@/lib/media-utils";
import { unlockPdf } from "@/lib/pdf-ops/protect-unlock";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfUnlockWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; durationMs: number; notes: string[] } | null>(null);

  const handleUnlock = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = await unlockPdf(bytes, password);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(file.name, "_unlocked", "pdf"),
        durationMs: performance.now() - started,
        notes: out.warnings,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Incorrect password or decryption failed."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Unlock PDF"
      description="Remove password encryption or restrictions from PDFs you own when you supply the valid password. (Does not crack unknown passwords.)"
      hasFiles={Boolean(file)}
      onFilesSelected={(files) => { setResult(null); setError(null); setFile(files[0]); }}
      processing={processing}
      progressLabel="Decrypting PDF locally with qpdf WASM…"
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <label className="block text-zinc-300">
              Current PDF password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter valid password" className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
            </label>
            <p className="text-[11px] text-zinc-400">
              Leave blank only for owner-restricted PDFs that allow opening without a user password.
            </p>
          </div>
          <button type="button" disabled={processing || !file} onClick={() => void handleUnlock()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Unlock className="h-4 w-4" />
            Unlock PDF
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} durationMs={result.durationMs} notes={result.notes} meta="Password removed" buttonLabel="Download Unlocked PDF" />}
          <button type="button" onClick={() => { setFile(null); setResult(null); setError(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Unlock className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{formatBytes(file.size)}</p>
        </div>
      )}
    </PdfShell>
  );
}
