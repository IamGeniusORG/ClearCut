"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Code2, Printer } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { htmlSnippetToPdfBytes, sanitizeHtmlSnippet } from "@/lib/pdf-ops/html-to-pdf";
import { bytesToBlob } from "@/lib/pdf-ops/utils";

const STARTER_HTML = `<h1>Quarterly Summary</h1>
<p>Prepared locally inside ClearCut PDF Suite with zero server uploads.</p>
<ul>
  <li>All conversions run directly in your browser.</li>
  <li>Scripts and event handlers are stripped before preview or export.</li>
  <li>Use Browser Print for full CSS styling and flexbox layout.</li>
</ul>`;

export function PdfHtmlToPdfWorkspace() {
  const [html, setHtml] = useState(STARTER_HTML);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const { cleanHtml: previewHtml, hasExternalUrls: hasExternal } = useMemo(() => {
    if (!isClient) {
      return { cleanHtml: "", hasExternalUrls: false };
    }
    return sanitizeHtmlSnippet(html);
  }, [html, isClient]);

  const handleExportPdf = async () => {
    setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await htmlSnippetToPdfBytes(html, "ClearCut HTML Export");
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: "clearcut_html.pdf",
        meta: `${out.pageCount} page(s)${out.hasExternalUrls ? " · external URLs skipped" : ""}`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export HTML to PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <SiteHeader subtitle="PDF Suite" />
      <main className="cc-container py-6 sm:py-8">
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">HTML to PDF</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
          Convert sanitized local HTML snippets into paginated PDFs locally. Arbitrary external URLs require a server Playwright worker due to browser CORS.
        </p>

        {error && <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">{error}</div>}
        {hasExternal && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            External http(s) references detected — skipped for local privacy and CORS safety.
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Code2 className="h-4 w-4 text-emerald-400" /> HTML Input
              </label>
              <textarea
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                rows={16}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 outline-none focus:border-emerald-500"
              />
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
              <p className="mb-2 text-xs font-semibold text-zinc-300">Sandboxed Preview</p>
              <iframe
                title="Sanitized HTML preview"
                sandbox=""
                srcDoc={`<!doctype html><html><body style="font-family:sans-serif;padding:20px;color:#111;background:#fff">${previewHtml}</body></html>`}
                className="h-[340px] w-full rounded-xl border border-zinc-800 bg-white"
              />
            </div>
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-5">
            <button type="button" disabled={processing} onClick={() => void handleExportPdf()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
              <Code2 className="h-4 w-4" />
              Export PDF
            </button>
            <button type="button" onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-900">
              <Printer className="h-3.5 w-3.5" />
              Print / Save via Browser
            </button>
            {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download PDF" />}
          </aside>
        </div>
      </main>
    </div>
  );
}
