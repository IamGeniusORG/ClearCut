"use client";

import { useState } from "react";
import { Play, Plus, Trash2, Workflow } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { mergePdfs } from "@/lib/pdf-ops/merge";
import { rotatePdf } from "@/lib/pdf-ops/rotate";
import { addPageNumbers } from "@/lib/pdf-ops/page-numbers";
import { addPdfWatermark } from "@/lib/pdf-ops/watermark";
import { compressPdf } from "@/lib/pdf-ops/compress";
import { protectPdf } from "@/lib/pdf-ops/protect-unlock";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

type StepKind = "rotate90" | "pageNumbers" | "watermark" | "compress" | "protect";

interface StepItem {
  id: string;
  kind: StepKind;
  value: string;
}

const STEP_LABELS: Record<StepKind, string> = {
  rotate90: "Rotate all 90° CW",
  pageNumbers: "Add page numbers",
  watermark: "Stamp watermark text",
  compress: "Lossless compress (qpdf)",
  protect: "Protect with password (AES-256)",
};

export function PdfWorkflowsWorkspace() {
  const [files, setFiles] = useState<File[]>([]);
  const [steps, setSteps] = useState<StepItem[]>([
    { id: "s1", kind: "watermark", value: "CONFIDENTIAL" },
    { id: "s2", kind: "pageNumbers", value: "Page {n} of {total}" },
  ]);
  const [addKind, setAddKind] = useState<StepKind>("compress");
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; meta: string; durationMs: number } | null>(null);

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        kind: addKind,
        value:
          addKind === "watermark"
            ? "DRAFT"
            : addKind === "pageNumbers"
              ? "Page {n} of {total}"
              : "",
      },
    ]);
  };

  const runPipeline = async () => {
    if (files.length === 0) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    const started = performance.now();

    try {
      let currentBytes: Uint8Array;
      if (files.length > 1) {
        setStatus(`Merging ${files.length} PDFs…`);
        const inputs = await Promise.all(
          files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))
        );
        currentBytes = (await mergePdfs(inputs)).bytes;
      } else {
        currentBytes = new Uint8Array(await files[0].arrayBuffer());
      }

      for (let i = 0; i < steps.length; i += 1) {
        const s = steps[i];
        setStatus(`Step ${i + 1}/${steps.length}: ${STEP_LABELS[s.kind]}…`);
        if (s.kind === "rotate90") {
          currentBytes = (await rotatePdf(currentBytes, { angle: 90, scope: "all" })).bytes;
        } else if (s.kind === "pageNumbers") {
          currentBytes = (
            await addPageNumbers(currentBytes, {
              position: "bottom-center",
              format: s.value || "Page {n} of {total}",
              startNumber: 1,
              firstPageToNumber: 1,
              fontSize: 11,
              marginPt: 22,
              colorHex: "#18181b",
              opacity: 0.85,
              fontFamily: "helvetica",
            })
          ).bytes;
        } else if (s.kind === "watermark") {
          currentBytes = (
            await addPdfWatermark(currentBytes, {
              mode: "text",
              text: s.value || "DRAFT",
              fontSize: 40,
              colorHex: "#0f172a",
              opacity: 0.22,
              rotationDeg: 35,
              position: "center",
              scope: "all",
            })
          ).bytes;
        } else if (s.kind === "compress") {
          currentBytes = (await compressPdf(currentBytes, "lossless")).bytes;
        } else if (s.kind === "protect") {
          if (!s.value.trim()) throw new Error("Enter a password for the Protect step.");
          currentBytes = (await protectPdf(currentBytes, { userPassword: s.value.trim() })).bytes;
        }
      }

      setResult({
        blob: bytesToBlob(currentBytes),
        filename: buildPdfFilename(files[0].name, "_workflow", "pdf"),
        meta: `${files.length} input(s) · ${steps.length} step(s)`,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Workflow failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Create a workflow"
      description="Chain multiple local PDF steps (auto-merge + rotate + watermark + page numbers + compress + AES-256 protect) in one run."
      multiple
      hasFiles={files.length > 0}
      onFilesSelected={(picked) => { setResult(null); setFiles(picked); }}
      processing={processing}
      progressLabel={status}
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Add Step</h2>
            <select value={addKind} onChange={(e) => setAddKind(e.target.value as StepKind)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-white">
              {Object.entries(STEP_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
            <button type="button" onClick={addStep} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2 font-semibold text-zinc-200 hover:border-emerald-500/50">
              <Plus className="h-3.5 w-3.5 text-emerald-400" /> Add Step
            </button>
          </div>
          <button type="button" disabled={processing || files.length === 0} onClick={() => void runPipeline()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Play className="h-4 w-4" />
            Run Workflow
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={result.meta} durationMs={result.durationMs} buttonLabel="Download PDF" />}
          <button type="button" onClick={() => { setFiles([]); setResult(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Clear files</button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <Workflow className="h-4 w-4 text-emerald-400" />
            Input: {files.map((f) => f.name).join(", ")}
          </span>
          {files.length > 1 && <p className="mt-1 text-zinc-400">Multiple files are merged automatically before Step 1.</p>}
        </div>
        <ol className="space-y-2.5">
          {steps.map((s, idx) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 font-mono font-bold text-emerald-300">{idx + 1}</span>
                <span className="font-semibold text-white">{STEP_LABELS[s.kind]}</span>
              </div>
              <div className="flex items-center gap-2">
                {(s.kind === "watermark" || s.kind === "pageNumbers" || s.kind === "protect") && (
                  <input
                    type={s.kind === "protect" ? "password" : "text"}
                    value={s.value}
                    onChange={(e) => setSteps((prev) => prev.map((x) => (x.id === s.id ? { ...x, value: e.target.value } : x)))}
                    placeholder={s.kind === "protect" ? "Password" : "Text / format"}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-white"
                  />
                )}
                <button type="button" onClick={() => setSteps((prev) => prev.filter((x) => x.id !== s.id))} className="text-zinc-500 hover:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </PdfShell>
  );
}
