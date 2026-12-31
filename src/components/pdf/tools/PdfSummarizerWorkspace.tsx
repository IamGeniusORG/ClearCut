"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { extractPdfTextPages } from "@/lib/pdf-ops/text-extract";
import {
  callOptionalOpenAiCompatible,
  summarizeTextLocally,
  type LocalSummaryResult,
} from "@/lib/pdf-ops/text-intelligence";
import { buildPdfFilename } from "@/lib/pdf-ops/utils";

export function PdfSummarizerWorkspace() {
  const pdf = usePdfDocument();
  const [maxSentences, setMaxSentences] = useState(5);
  const [endpointUrl, setEndpointUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("gpt-4o-mini");
  const [localRes, setLocalRes] = useState<LocalSummaryResult | null>(null);
  const [aiText, setAiText] = useState("");
  const [processing, setProcessing] = useState(false);

  const handleSummarize = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    setAiText("");
    try {
      const pages = await extractPdfTextPages(pdf.loaded.bytes, pdf.loaded.password);
      const fullText = pages.map((p) => p.plainText).join("\n\n");
      const summary = summarizeTextLocally(fullText, maxSentences);
      setLocalRes(summary);

      if (endpointUrl.trim() && apiKey.trim()) {
        const res = await callOptionalOpenAiCompatible({
          endpointUrl,
          apiKey,
          model,
          systemPrompt: "Summarize the document into clear bullet points with key takeaways.",
          userText: fullText,
        });
        setAiText(res);
      }
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Summarization failed.");
    } finally {
      setProcessing(false);
    }
  };

  const exportText =
    aiText ||
    (localRes
      ? `# Summary\n\n${localRes.summarySentences.map((s) => `- ${s}`).join("\n")}\n\n## Keywords\n${localRes.keywords.join(", ")}`
      : "");

  return (
    <PdfShell
      title="AI Summarizer"
      description="Instant local extractive summary & keyword extraction (zero uploads), plus optional user-supplied OpenAI-compatible API."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setLocalRes(null); setAiText(""); void pdf.loadFile(files[0]); }}
      processing={processing || pdf.loading}
      progressLabel="Analyzing document…"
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
              Key sentences: <span className="font-mono text-white">{maxSentences}</span>
              <input type="range" min={3} max={10} value={maxSentences} onChange={(e) => setMaxSentences(Number(e.target.value))} className="mt-1 w-full accent-emerald-500" />
            </label>
            <details className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <summary className="cursor-pointer font-semibold text-zinc-300">Optional LLM API (BYO key)</summary>
              <div className="mt-2.5 space-y-2">
                <p className="text-[11px] text-amber-200/90">Leave blank for 100% offline local summary. Text only leaves your browser if you supply an endpoint and key.</p>
                <input type="url" value={endpointUrl} onChange={(e) => setEndpointUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white" />
                <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API key" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white" />
                <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model name" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-white" />
              </div>
            </details>
          </div>
          <button type="button" disabled={processing || !pdf.loaded} onClick={() => void handleSummarize()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Sparkles className="h-4 w-4" />
            Summarize PDF
          </button>
          {exportText && pdf.loaded && (
            <PdfResultCard
              blob={new Blob([exportText], { type: "text/markdown;charset=utf-8" })}
              filename={buildPdfFilename(pdf.loaded.file.name, "_summary", "md")}
              meta={localRes ? `${localRes.wordCount} words · ~${localRes.readingTimeMin} min read` : undefined}
              buttonLabel="Download Summary (.md)"
            />
          )}
          <button type="button" onClick={() => { setLocalRes(null); setAiText(""); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {localRes && (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
          <div>
            <h2 className="text-sm font-bold text-white">Local Extractive Summary</h2>
            <p className="mt-0.5 text-xs text-zinc-400">{localRes.wordCount} words · ~{localRes.readingTimeMin} min read</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-200">
              {localRes.summarySentences.map((s, i) => (
                <li key={i} className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2">{s}</li>
              ))}
            </ul>
          </div>
          {localRes.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {localRes.keywords.map((kw) => (
                <span key={kw} className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">{kw}</span>
              ))}
            </div>
          )}
          {aiText && (
            <div className="border-t border-zinc-800 pt-4">
              <h3 className="text-sm font-bold text-emerald-300">LLM Summary</h3>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-zinc-200">{aiText}</pre>
            </div>
          )}
        </div>
      )}
    </PdfShell>
  );
}
