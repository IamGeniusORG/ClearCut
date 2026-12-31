"use client";

import { useState } from "react";
import { Copy, FileCode2 } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import {
  extractedPagesToMarkdown,
  extractPdfTextPages,
} from "@/lib/pdf-ops/text-extract";
import { buildPdfFilename } from "@/lib/pdf-ops/utils";

export function PdfToMarkdownWorkspace() {
  const pdf = usePdfDocument();
  const [markdown, setMarkdown] = useState("");
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [durationMs, setDurationMs] = useState(0);

  const runExtract = async (file: File) => {
    setMarkdown("");
    const state = await pdf.loadFile(file);
    if (!state) return;
    setProcessing(true);
    const started = performance.now();
    try {
      const pages = await extractPdfTextPages(state.bytes, state.password);
      setMarkdown(extractedPagesToMarkdown(pages));
      setDurationMs(performance.now() - started);
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Extraction failed.");
    } finally {
      setProcessing(false);
    }
  };

  const mdBlob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });

  return (
    <PdfShell
      title="PDF to Markdown"
      description="Extract structured headings, paragraphs, and bullet lists locally into clean Markdown."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => void runExtract(files[0])}
      processing={processing || pdf.loading}
      progressLabel="Extracting text locally…"
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <button
            type="button"
            disabled={!markdown}
            onClick={() => {
              void navigator.clipboard.writeText(markdown);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-900 disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? "Copied!" : "Copy Markdown"}
          </button>
          {markdown && pdf.loaded && (
            <PdfResultCard
              blob={mdBlob}
              filename={buildPdfFilename(pdf.loaded.file.name, "", "md")}
              durationMs={durationMs}
              meta={`${markdown.split(/\s+/).filter(Boolean).length} words`}
              buttonLabel="Download .md"
            />
          )}
          <button type="button" onClick={() => { setMarkdown(""); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-zinc-300">
            <FileCode2 className="h-4 w-4 text-emerald-400" />
            Extracted Markdown Preview
          </div>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            rows={18}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 outline-none focus:border-emerald-500"
          />
        </div>
      )}
    </PdfShell>
  );
}
