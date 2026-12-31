"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eraser, PenTool } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { renderPdfPageToCanvas } from "@/lib/pdf-ops/pdfjs-loader";
import { applyPdfOverlays } from "@/lib/pdf-ops/sign-overlay";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

export function PdfSignWorkspace() {
  const pdf = usePdfDocument();
  const [pageNum, setPageNum] = useState(1);
  const [sigMode, setSigMode] = useState<"draw" | "type">("draw");
  const [typedText, setTypedText] = useState("Jane Doe");
  const [color, setColor] = useState("#0f172a");
  const [posX, setPosX] = useState(0.55);
  const [posY, setPosY] = useState(0.78);
  const [widthPct, setWidthPct] = useState(0.32);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; filename: string; durationMs: number } | null>(null);
  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const doc = pdf.loaded?.doc;
    const canvas = pageCanvasRef.current;
    if (!doc || !canvas) return;
    let active = true;
    doc.getPage(pageNum).then(async (page) => {
      if (!active) { page.cleanup(); return; }
      const vp = page.getViewport({ scale: 1 });
      await renderPdfPageToCanvas(page, canvas, Math.min(1.5, 640 / Math.max(vp.width, 1)));
      page.cleanup();
    }).catch(() => {});
    return () => { active = false; };
  }, [pdf.loaded?.doc, pageNum]);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d");
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
    c.setPointerCapture(e.pointerId);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !padRef.current) return;
    const c = padRef.current;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.lineTo(((e.clientX - rect.left) / rect.width) * c.width, ((e.clientY - rect.top) / rect.height) * c.height);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearPad = () => {
    const c = padRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const handleApply = async () => {
    if (!pdf.loaded) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      let sigCanvas: HTMLCanvasElement;
      if (sigMode === "type") {
        sigCanvas = document.createElement("canvas");
        sigCanvas.width = 500;
        sigCanvas.height = 140;
        const ctx = sigCanvas.getContext("2d")!;
        ctx.fillStyle = color;
        ctx.font = "italic 64px Georgia, serif";
        ctx.textBaseline = "middle";
        ctx.fillText(typedText.trim() || "Signature", 16, 70);
      } else {
        if (!padRef.current) throw new Error("Draw your signature first.");
        sigCanvas = padRef.current;
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        sigCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode signature."))), "image/png");
      });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const out = await applyPdfOverlays(pdf.loaded.bytes, [
        {
          id: "sig-1",
          pageNumber: pageNum,
          imageBytes: bytes,
          imageMime: "image/png",
          xPct: posX,
          yPct: posY,
          widthPct,
          heightPct: widthPct * 0.28,
        },
      ]);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_signed", "pdf"),
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to sign PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Sign PDF"
      description="Draw or type a visual signature and place it accurately on any page. (Visual placement only — not X.509 cryptographic signing.)"
      hasFiles={Boolean(pdf.loaded)}
      onFilesSelected={(files) => { setResult(null); setPageNum(1); void pdf.loadFile(files[0]); }}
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
            <div className="grid grid-cols-2 gap-1.5">
              {(["draw", "type"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setSigMode(m)} className={`rounded-lg border py-2 font-semibold capitalize ${sigMode === m ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-800 bg-zinc-950 text-zinc-300"}`}>
                  {m}
                </button>
              ))}
            </div>

            {sigMode === "draw" ? (
              <div className="space-y-1.5">
                <canvas
                  ref={padRef}
                  width={440}
                  height={130}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerCancel={endDraw}
                  className="w-full touch-none rounded-xl border border-zinc-700 bg-white"
                />
                <button type="button" onClick={clearPad} className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white">
                  <Eraser className="h-3 w-3" /> Clear pad
                </button>
              </div>
            ) : (
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-serif text-base italic text-white"
              />
            )}

            <label className="block text-zinc-300">
              Ink color
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-0.5" />
            </label>
            <label className="block text-zinc-300">
              Horizontal (X): <span className="font-mono text-white">{Math.round(posX * 100)}%</span>
              <input type="range" min={0.02} max={0.78} step={0.01} value={posX} onChange={(e) => setPosX(Number(e.target.value))} className="mt-1 w-full accent-emerald-500" />
            </label>
            <label className="block text-zinc-300">
              Vertical (Y): <span className="font-mono text-white">{Math.round(posY * 100)}%</span>
              <input type="range" min={0.02} max={0.9} step={0.01} value={posY} onChange={(e) => setPosY(Number(e.target.value))} className="mt-1 w-full accent-emerald-500" />
            </label>
            <label className="block text-zinc-300">
              Width: <span className="font-mono text-white">{Math.round(widthPct * 100)}%</span>
              <input type="range" min={0.12} max={0.6} step={0.02} value={widthPct} onChange={(e) => setWidthPct(Number(e.target.value))} className="mt-1 w-full accent-emerald-500" />
            </label>
          </div>

          <button type="button" disabled={processing || !pdf.loaded} onClick={handleApply} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <PenTool className="h-4 w-4" />
            Place Signature
          </button>

          {result && <PdfResultCard blob={result.blob} filename={result.filename} durationMs={result.durationMs} meta={`Signed page ${pageNum}`} buttonLabel="Download PDF" />}
          <button type="button" onClick={() => { setResult(null); void pdf.clear(); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Choose another PDF</button>
        </>
      }
    >
      {pdf.loaded && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="truncate font-medium text-zinc-200">{pdf.loaded.file.name}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={pageNum <= 1} onClick={() => setPageNum((p) => p - 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <span className="font-mono">{pageNum} / {pdf.loaded.pageCount}</span>
              <button type="button" disabled={pageNum >= pdf.loaded.pageCount} onClick={() => setPageNum((p) => p + 1)} className="rounded-lg border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="flex justify-center rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="relative inline-block overflow-hidden rounded shadow-xl">
              <canvas ref={pageCanvasRef} className="block max-h-[68vh] w-auto max-w-full bg-white" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex items-center justify-center rounded border-2 border-dashed border-emerald-500 bg-emerald-500/10 text-[11px] font-semibold text-emerald-700"
                style={{ left: `${posX * 100}%`, top: `${posY * 100}%`, width: `${widthPct * 100}%`, height: `${widthPct * 28}%` }}
              >
                Signature
              </div>
            </div>
          </div>
        </div>
      )}
    </PdfShell>
  );
}
