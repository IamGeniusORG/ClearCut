"use client";

import { useState } from "react";
import { Minimize2 } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { formatBytes, formatPercentDelta } from "@/lib/media-utils";
import { compressPdf, type PdfCompressMode } from "@/lib/pdf-ops/compress";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfCompressWorkspace() {
  const pdf = usePdfDocument();
  const [mode, setMode] = useState<PdfCompressMode>("lossless");
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    meta: string;
    durationMs: number;
    notes: string[];
  } | null>(null);

  const handleCompress = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await compressPdf(
        pdf.loaded.bytes,
        mode,
        pdf.loaded.password,
        (label, pct) => {
          setProgressLabel(label);
          setProgressPercent(pct);
        }
      );
      const delta = formatPercentDelta(out.originalBytes, out.bytes.byteLength);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_compressed", "pdf"),
        meta: `${out.pageCount} pages · ${delta} (${formatBytes(out.originalBytes)} → ${formatBytes(out.bytes.byteLength)})`,
        durationMs: performance.now() - started,
        notes: out.warnings,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to compress PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Compress PDF"
      description="Shrink PDFs locally with lossless qpdf stream optimization or smaller rasterized presets."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); void pdf.loadFile(files[0]); }}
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
            <h2 className="text-sm font-bold text-white">Compression Mode</h2>
            {(
              [
                { id: "lossless", label: "Lossless (Recommended)", desc: "Uses qpdf stream cleanup. Preserves crisp vectors & selectable text." },
                { id: "balanced", label: "Balanced Raster (135 DPI)", desc: "Good for heavy scans. Flattens selectable text to images." },
                { id: "strong", label: "Strong Raster (96 DPI)", desc: "Maximum shrinkage for sharing. Flattens text & lowers DPI." },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  mode === opt.id
                    ? "border-emerald-400 bg-emerald-500/15"
                    : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                }`}
              >
                <p className="font-semibold text-white">{opt.label}</p>
                <p className="mt-0.5 text-[11px] text-zinc-400">{opt.desc}</p>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={processing || !pdf.loaded}
            onClick={handleCompress}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Minimize2 className="h-4 w-4" />
            Compress PDF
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
            onClick={() => { setResult(null); void pdf.clear(); }}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Choose another PDF
          </button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Minimize2 className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{pdf.loaded.file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">
            {pdf.loaded.pageCount} pages · {formatBytes(pdf.loaded.file.size)}
          </p>
        </div>
      )}
    </PdfShell>
  );
}
