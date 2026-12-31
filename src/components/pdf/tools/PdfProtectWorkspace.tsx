"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { formatBytes } from "@/lib/media-utils";
import { protectPdf } from "@/lib/pdf-ops/protect-unlock";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfProtectWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [userPassword, setUserPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [bits, setBits] = useState<256 | 128>(256);
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowModify, setAllowModify] = useState(false);
  const [allowExtract, setAllowExtract] = useState(false);
  const [allowAnnotate, setAllowAnnotate] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number; notes: string[] } | null>(null);

  const handleProtect = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = await protectPdf(bytes, {
        userPassword,
        ownerPassword: ownerPassword || undefined,
        bits,
        allowPrint,
        allowModify,
        allowExtract,
        allowAnnotate,
      });
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(file.name, "_protected", "pdf"),
        meta: `AES-${bits} encrypted via qpdf 12.4.2`,
        durationMs: performance.now() - started,
        notes: out.warnings,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Encryption failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Protect PDF"
      description="Encrypt PDFs locally with real AES-256 (or AES-128) password protection via lazy-loaded qpdf 12.4.2 WASM."
      badge="AES-256"
      hasFiles={Boolean(file)}
      onFilesSelected={(files) => { setResult(null); setError(null); setFile(files[0]); }}
      processing={processing}
      progressLabel="Encrypting PDF with qpdf WASM…"
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <label className="block text-zinc-300">
              Open password (required)
              <input type="password" value={userPassword} onChange={(e) => setUserPassword(e.target.value)} placeholder="Enter strong password" className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
            </label>
            <label className="block text-zinc-300">
              Owner password (optional)
              <input type="password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} placeholder="Defaults to open password" className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {([256, 128] as const).map((b) => (
                <button key={b} type="button" onClick={() => setBits(b)} className={`rounded-lg border py-1.5 font-mono font-semibold ${bits === b ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-800 bg-zinc-950 text-zinc-300"}`}>
                  AES-{b}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 pt-1 text-zinc-300">
              <p className="font-semibold text-zinc-200">Permissions</p>
              <label className="flex items-center gap-2"><input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} className="accent-emerald-500" /> Allow printing</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={allowModify} onChange={(e) => setAllowModify(e.target.checked)} className="accent-emerald-500" /> Allow modifying</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={allowExtract} onChange={(e) => setAllowExtract(e.target.checked)} className="accent-emerald-500" /> Allow copying text/images</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={allowAnnotate} onChange={(e) => setAllowAnnotate(e.target.checked)} className="accent-emerald-500" /> Allow annotations</label>
            </div>
          </div>

          <button type="button" disabled={processing || !file || !userPassword} onClick={() => void handleProtect()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Lock className="h-4 w-4" />
            Encrypt PDF
          </button>

          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} notes={result.notes} buttonLabel="Download Protected PDF" />}
          <button type="button" onClick={() => { setFile(null); setResult(null); setError(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Lock className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{formatBytes(file.size)}</p>
        </div>
      )}
    </PdfShell>
  );
}
