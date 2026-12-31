"use client";

import { useRef, useState } from "react";
import { ScanText } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { runOcrOnPdf } from "@/lib/pdf-ops/ocr";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

const LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "spa", label: "Spanish" },
  { code: "fra", label: "French" },
  { code: "deu", label: "German" },
  { code: "ita", label: "Italian" },
  { code: "por", label: "Portuguese" },
  { code: "hin", label: "Hindi" },
  { code: "jpn", label: "Japanese" },
];

export function PdfOcrWorkspace() {
  const pdf = usePdfDocument();
  const [language, setLanguage] = useState("eng");
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [extractedText, setExtractedText] = useState("");
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleOcr = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setResult(null);
    setExtractedText("");
    setProcessing(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();
    try {
      const out = await runOcrOnPdf(
        pdf.loaded.bytes,
        { language, dpi: 150, password: pdf.loaded.password },
        (label, pct) => {
          setProgressLabel(label);
          setProgressPercent(pct);
        },
        controller.signal
      );
      setExtractedText(out.extractedText);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_ocr", "pdf"),
        meta: `${out.pageCount} searchable page(s) · ${language}`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        pdf.setError("OCR cancelled.");
      } else {
        pdf.setError(err instanceof Error ? err.message : "OCR failed.");
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="OCR PDF"
      description="Turn scanned PDFs into searchable PDFs and extracted text locally using lazy-loaded Tesseract.js."
      badge="LOCAL OCR"
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); setExtractedText(""); void pdf.loadFile(files[0]); }}
      processing={processing || pdf.loading}
      progressLabel={pdf.loading ? "Opening PDF…" : progressLabel}
      progressPercent={progressPercent}
      onCancel={() => abortRef.current?.abort()}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <label className="block text-zinc-300">
              Document language
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white">
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </label>
            <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px] text-zinc-400">
              Language traineddata downloads once on demand (~2–15 MB) and caches inside your browser. Zero document bytes leave your device.
            </p>
          </div>
          <button type="button" disabled={processing || !pdf.loaded} onClick={() => void handleOcr()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <ScanText className="h-4 w-4" />
            Run OCR
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download Searchable PDF" />}
          <button type="button" onClick={() => { setResult(null); setExtractedText(""); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
          <p className="text-sm font-semibold text-white">{pdf.loaded.file.name}</p>
          <p className="mt-0.5 font-mono text-xs text-zinc-400">{pdf.loaded.pageCount} page(s)</p>
          {extractedText && (
            <textarea
              readOnly
              value={extractedText}
              rows={16}
              className="mt-4 w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200"
            />
          )}
        </div>
      )}
    </PdfShell>
  );
}
