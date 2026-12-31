"use client";

import { useState } from "react";
import { FormInput, Plus, Trash2 } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import {
  fillAndAddPdfFormFields,
  inspectPdfFormFields,
  type NewPdfFormFieldSpec,
  type PdfFormFieldInfo,
} from "@/lib/pdf-ops/forms";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfFormsWorkspace() {
  const pdf = usePdfDocument();
  const [fields, setFields] = useState<PdfFormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [newFields, setNewFields] = useState<NewPdfFormFieldSpec[]>([]);
  const [flatten, setFlatten] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const loadAndInspect = async (file: File) => {
    setResult(null);
    setNewFields([]);
    const state = await pdf.loadFile(file);
    if (!state) return;
    try {
      const detected = await inspectPdfFormFields(state.bytes);
      setFields(detected);
      const init: Record<string, string | boolean> = {};
      for (const f of detected) {
        init[f.name] = Array.isArray(f.value) ? (f.value[0] ?? "") : f.value;
      }
      setValues(init);
    } catch {
      setFields([]);
      setValues({});
    }
  };

  const addNewField = (type: "text" | "checkbox") => {
    const idx = newFields.length + 1;
    setNewFields((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: `${type}_field_${idx}`,
        type,
        pageNumber: 1,
        xPct: 0.1,
        yPct: Math.min(0.85, 0.12 + (idx - 1) * 0.08),
        widthPct: type === "text" ? 0.35 : 0.05,
        heightPct: 0.045,
        defaultValue: "",
      },
    ]);
  };

  const handleSave = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await fillAndAddPdfFormFields(pdf.loaded.bytes, values, newFields, flatten);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_filled", "pdf"),
        meta: `${out.fieldCount} form field${out.fieldCount === 1 ? "" : "s"}${flatten ? " (flattened)" : ""}`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to save form PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="PDF Forms"
      description="Inspect and fill existing AcroForm fields or add new fillable text inputs and checkboxes locally."
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => void loadAndInspect(files[0])}
      processing={processing || pdf.loading}
      error={pdf.error}
      onDismissError={() => pdf.setError(null)}
      passwordRequired={pdf.passwordRequired}
      passwordError={pdf.passwordError}
      onPasswordSubmit={(pw) => void pdf.submitPassword(pw)}
      onPasswordCancel={pdf.cancelPassword}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Add Fillable Fields</h2>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => addNewField("text")} className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 py-2 font-semibold text-zinc-200 hover:border-emerald-500/50">
                <Plus className="h-3.5 w-3.5 text-emerald-400" /> Text Field
              </button>
              <button type="button" onClick={() => addNewField("checkbox")} className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 py-2 font-semibold text-zinc-200 hover:border-emerald-500/50">
                <Plus className="h-3.5 w-3.5 text-emerald-400" /> Checkbox
              </button>
            </div>
            <label className="flex items-center gap-2 text-zinc-300">
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} className="accent-emerald-500" />
              Flatten fields after filling (lock values)
            </label>
          </div>
          <button type="button" disabled={processing || !pdf.loaded} onClick={handleSave} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <FormInput className="h-4 w-4" />
            Save Form PDF
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download PDF" />}
          <button type="button" onClick={() => { setResult(null); setFields([]); setNewFields([]); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
            <h2 className="text-sm font-bold text-white">Detected Fields ({fields.length})</h2>
            {fields.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-400">
                No existing AcroForm fields detected. Use the sidebar buttons to add new fillable text or checkbox fields.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {fields.map((f) => (
                  <label key={f.name} className="block text-xs text-zinc-300">
                    <span className="font-mono text-zinc-400">{f.name}</span>
                    {f.type === "checkbox" ? (
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(values[f.name])}
                          onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.checked }))}
                          className="accent-emerald-500"
                        />
                        <span>Checked</span>
                      </div>
                    ) : f.options && f.options.length > 0 ? (
                      <select
                        value={String(values[f.name] ?? "")}
                        onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white"
                      >
                        {f.options.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={String(values[f.name] ?? "")}
                        onChange={(e) => setValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white"
                      />
                    )}
                  </label>
                ))}
              </div>
            )}
          </section>

          {newFields.length > 0 && (
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
              <h2 className="text-sm font-bold text-white">New Fields ({newFields.length})</h2>
              <div className="mt-3 space-y-2">
                {newFields.map((nf) => (
                  <div key={nf.id} className="grid grid-cols-[1fr_70px_70px_auto] items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={nf.name}
                      onChange={(e) => setNewFields((prev) => prev.map((x) => (x.id === nf.id ? { ...x, name: e.target.value } : x)))}
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      max={pdf.loaded?.pageCount ?? 1}
                      value={nf.pageNumber}
                      onChange={(e) => setNewFields((prev) => prev.map((x) => (x.id === nf.id ? { ...x, pageNumber: Number(e.target.value) || 1 } : x)))}
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-white"
                      title="Page number"
                    />
                    <span className="rounded bg-zinc-800 px-2 py-1 text-center font-mono text-[10px] uppercase text-zinc-300">{nf.type}</span>
                    <button type="button" onClick={() => setNewFields((prev) => prev.filter((x) => x.id !== nf.id))} className="text-zinc-500 hover:text-rose-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PdfShell>
  );
}
