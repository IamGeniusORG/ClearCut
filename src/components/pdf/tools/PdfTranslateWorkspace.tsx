"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { extractPdfTextPages } from "@/lib/pdf-ops/text-extract";
import { callOptionalOpenAiCompatible } from "@/lib/pdf-ops/text-intelligence";
import { buildPdfFilename } from "@/lib/pdf-ops/utils";

const TARGET_LANGS = ["Spanish", "French", "German", "Hindi", "Japanese", "Chinese", "Portuguese", "Arabic"];

export function PdfTranslateWorkspace() {
  const pdf = usePdfDocument();
  const [targetLang, setTargetLang] = useState("Spanish");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("gpt-4o-mini");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [processing, setProcessing] = useState(false);

  const handleLoad = async (file: File) => {
    setTranslatedText("");
    const state = await pdf.loadFile(file);
    if (!state) return;
    const pages = await extractPdfTextPages(state.bytes, state.password);
    setSourceText(pages.map((p) => p.plainText).join("\n\n"));
  };

  const handleTranslate = async () => {
    if (!sourceText.trim()) return;
    pdf.setError(null);
    if (!endpointUrl.trim() || !apiKey.trim()) {
      pdf.setError("Provide an OpenAI-compatible endpoint URL and API key to translate. Extracted source text stays local below.");
      return;
    }
    setProcessing(true);
    try {
      const out = await callOptionalOpenAiCompatible({
        endpointUrl,
        apiKey,
        model,
        systemPrompt: `Translate the following document accurately into ${targetLang}. Preserve paragraph breaks.`,
        userText: sourceText,
      });
      setTranslatedText(out);
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Translation failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Translate PDF"
      description="Extract PDF text locally and translate into any language via your own opt-in OpenAI-compatible endpoint (zero silent uploads)."
      badge="BYO KEY"
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => void handleLoad(files[0])}
      processing={processing || pdf.loading}
      progressLabel="Translating…"
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-2.5 text-xs">
            <label className="block text-zinc-300">
              Target language
              <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white">
                {TARGET_LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            <input type="url" value={endpointUrl} onChange={(e) => setEndpointUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white" />
            <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API key (stored only in RAM)" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white" />
            <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model name" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 font-mono text-white" />
            <p className="text-[11px] text-amber-200/90">
              No bundled neural translation model is downloaded. Text is only sent when you enter your endpoint &amp; click Translate.
            </p>
          </div>
          <button type="button" disabled={processing || !sourceText} onClick={() => void handleTranslate()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Languages className="h-4 w-4" />
            Translate to {targetLang}
          </button>
          {translatedText && pdf.loaded && (
            <PdfResultCard
              blob={new Blob([translatedText], { type: "text/plain;charset=utf-8" })}
              filename={buildPdfFilename(pdf.loaded.file.name, `_translated_${targetLang.toLowerCase()}`, "txt")}
              buttonLabel="Download Translation (.txt)"
            />
          )}
          <button type="button" onClick={() => { setSourceText(""); setTranslatedText(""); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <p className="mb-2 text-xs font-semibold text-zinc-300">Extracted Source Text</p>
            <textarea value={sourceText} onChange={(e) => setSourceText(e.target.value)} rows={16} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200" />
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <p className="mb-2 text-xs font-semibold text-emerald-300">Translated ({targetLang})</p>
            <textarea readOnly value={translatedText} rows={16} placeholder="Translation output appears here…" className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200" />
          </div>
        </div>
      )}
    </PdfShell>
  );
}
