"use client";

import { useState } from "react";
import { Presentation } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { pdfToPptxBlob } from "@/lib/pdf-ops/office-export";
import { buildPdfFilename } from "@/lib/pdf-ops/utils";

export function PdfToPptWorkspace() {
  const pdf = usePdfDocument();
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const handleConvert = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await pdfToPptxBlob(
        pdf.loaded.bytes,
        pdf.loaded.password,
        144,
        (cur, tot) => {
          setProgressLabel(`Rendering slide ${cur} of ${tot}…`);
          setProgressPercent(Math.round((cur / tot) * 100));
        }
      );
      setResult({
        blob: out.blob,
        filename: buildPdfFilename(pdf.loaded.file.name, "", "pptx"),
        meta: `${out.pageCount} visual slide(s)`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "PPTX export failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="PDF to PowerPoint"
      description="Convert PDF pages into a clean widescreen 16:9 .pptx slide deck locally via PptxGenJS."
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
          <p className="text-xs text-zinc-400">
            Each PDF page becomes a crisp visual 16:9 slide (144 DPI) inside an editable PowerPoint file.
          </p>
          <button type="button" disabled={processing || !pdf.loaded} onClick={() => void handleConvert()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Presentation className="h-4 w-4" />
            Convert to PPTX
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download .pptx" />}
          <button type="button" onClick={() => { setResult(null); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Presentation className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold text-white">{pdf.loaded.file.name}</p>
          <p className="mt-1 font-mono text-xs text-zinc-400">{pdf.loaded.pageCount} pages → {pdf.loaded.pageCount} slides</p>
        </div>
      )}
    </PdfShell>
  );
}
