"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import {
  pdfToTableData,
  rowsToCsvBlob,
  rowsToXlsxBlob,
} from "@/lib/pdf-ops/office-export";
import { buildPdfFilename } from "@/lib/pdf-ops/utils";

export function PdfToExcelWorkspace() {
  const pdf = usePdfDocument();
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [processing, setProcessing] = useState(false);
  const [rows, setRows] = useState<string[][]>([]);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const handleExtract = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const data = await pdfToTableData(pdf.loaded.bytes, pdf.loaded.password);
      setRows(data.rows);
      const blob =
        format === "csv" ? rowsToCsvBlob(data.rows) : await rowsToXlsxBlob(data.rows);
      setResult({
        blob,
        filename: buildPdfFilename(pdf.loaded.file.name, "", format),
        meta: `${data.rows.length} rows across ${data.pageCount} page(s)`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Spreadsheet export failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="PDF to Excel"
      description="Extract tabular text rows from PDFs locally into clean .xlsx spreadsheets or .csv files."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); setRows([]); void pdf.loadFile(files[0]); }}
      processing={processing || pdf.loading}
      progressLabel="Extracting table rows…"
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {(["xlsx", "csv"] as const).map((f) => (
              <button key={f} type="button" onClick={() => { setFormat(f); setResult(null); }} className={`rounded-lg border py-2 font-mono font-semibold uppercase ${format === f ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-800 bg-zinc-950 text-zinc-300"}`}>
                .{f}
              </button>
            ))}
          </div>
          <button type="button" disabled={processing || !pdf.loaded} onClick={() => void handleExtract()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <FileSpreadsheet className="h-4 w-4" />
            Extract to .{format.toUpperCase()}
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel={`Download .${format}`} />}
          <button type="button" onClick={() => { setResult(null); setRows([]); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
          <p className="text-xs font-semibold text-zinc-300">
            {rows.length > 0 ? `Preview (${Math.min(rows.length, 25)} of ${rows.length} rows)` : `${pdf.loaded.file.name} (${pdf.loaded.pageCount} pages)`}
          </p>
          {rows.length > 0 && (
            <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left font-mono text-[11px]">
                <tbody>
                  {rows.slice(0, 25).map((r, ri) => (
                    <tr key={ri} className="border-b border-zinc-800/70 odd:bg-zinc-950/50">
                      {r.map((cell, ci) => (
                        <td key={ci} className="px-2.5 py-1.5 text-zinc-300">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </PdfShell>
  );
}
