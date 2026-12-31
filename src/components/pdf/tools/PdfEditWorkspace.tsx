"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eraser, Highlighter, PencilLine, Save, Square, Type } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { renderPdfPageToCanvas } from "@/lib/pdf-ops/pdfjs-loader";
import { applyPdfOverlays } from "@/lib/pdf-ops/sign-overlay";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

type EditTool = "pen" | "highlight" | "rect" | "text";

export function PdfEditWorkspace() {
  const pdf = usePdfDocument();
  const [pageNum, setPageNum] = useState(1);
  const [tool, setTool] = useState<EditTool>("pen");
  const [color, setColor] = useState("#10b981");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [textValue, setTextValue] = useState("Approved");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; filename: string; durationMs: number } | null>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<{ x: number; y: number } | null>(null);
  const rectSnapRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const doc = pdf.loaded?.doc;
    const base = baseCanvasRef.current;
    const draw = drawCanvasRef.current;
    if (!doc || !base || !draw) return;
    let active = true;
    doc.getPage(pageNum).then(async (page) => {
      if (!active) { page.cleanup(); return; }
      const vp = page.getViewport({ scale: 1 });
      const rendered = await renderPdfPageToCanvas(page, base, Math.min(1.6, 720 / Math.max(vp.width, 1)));
      draw.width = rendered.width;
      draw.height = rendered.height;
      page.cleanup();
    }).catch(() => {});
    return () => { active = false; };
  }, [pdf.loaded?.doc, pageNum]);

  const toCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = drawCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = drawCanvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const pt = toCanvasPt(e);
    if (tool === "text") {
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.max(16, strokeWidth * 5)}px sans-serif`;
      ctx.fillText(textValue || "Note", pt.x, pt.y);
      return;
    }
    drawingRef.current = pt;
    c.setPointerCapture(e.pointerId);
    if (tool === "rect") {
      rectSnapRef.current = ctx.getImageData(0, 0, c.width, c.height);
    } else {
      ctx.strokeStyle = color;
      ctx.globalAlpha = tool === "highlight" ? 0.35 : 1;
      ctx.lineWidth = tool === "highlight" ? strokeWidth * 5 : strokeWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = drawingRef.current;
    const c = drawCanvasRef.current;
    const ctx = c?.getContext("2d");
    if (!start || !c || !ctx) return;
    const pt = toCanvasPt(e);
    if (tool === "rect") {
      if (rectSnapRef.current) ctx.putImageData(rectSnapRef.current, 0, 0);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 1;
      ctx.lineWidth = strokeWidth;
      ctx.strokeRect(start.x, start.y, pt.x - start.x, pt.y - start.y);
    } else {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  };

  const onUp = () => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (ctx) ctx.globalAlpha = 1;
    drawingRef.current = null;
    rectSnapRef.current = null;
  };

  const clearOverlay = () => {
    const c = drawCanvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const handleSave = async () => {
    if (!pdf.loaded || !drawCanvasRef.current) return;
    pdf.setError(null);
    setProcessing(true);
    const started = performance.now();
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        drawCanvasRef.current!.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Could not encode annotations."))),
          "image/png"
        );
      });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const out = await applyPdfOverlays(pdf.loaded.bytes, [
        {
          id: `edit-p${pageNum}`,
          pageNumber: pageNum,
          imageBytes: bytes,
          imageMime: "image/png",
          xPct: 0,
          yPct: 0,
          widthPct: 1,
          heightPct: 1,
        },
      ]);
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(pdf.loaded.file.name, "_edited", "pdf"),
        durationMs: performance.now() - started,
      });
    } catch (err) {
      pdf.setError(err instanceof Error ? err.message : "Failed to save edited PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Edit PDF"
      description="Annotate PDF pages with freehand ink, highlights, rectangles, and text labels right in your browser."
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
            <h2 className="text-sm font-bold text-white">Annotation Tools</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["pen", "Pen", PencilLine],
                  ["highlight", "Highlight", Highlighter],
                  ["rect", "Box", Square],
                  ["text", "Text", Type],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 font-semibold ${
                    tool === id
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {tool === "text" && (
              <label className="block text-zinc-300">
                Text to stamp (click page to place)
                <input
                  type="text"
                  value={textValue}
                  onChange={(e) => setTextValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-white"
                />
              </label>
            )}
            <label className="block text-zinc-300">
              Color
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-0.5" />
            </label>
            <label className="block text-zinc-300">
              Size: <span className="font-mono text-white">{strokeWidth}</span>
              <input type="range" min={2} max={12} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} className="mt-1 w-full accent-emerald-500" />
            </label>
            <button type="button" onClick={clearOverlay} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-zinc-300 hover:bg-zinc-900">
              <Eraser className="h-3.5 w-3.5" /> Clear page annotations
            </button>
          </div>
          <button type="button" disabled={processing || !pdf.loaded} onClick={handleSave} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <Save className="h-4 w-4" />
            Save Edited PDF
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} durationMs={result.durationMs} buttonLabel="Download PDF" />}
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
              <canvas ref={baseCanvasRef} className="block max-h-[68vh] w-auto max-w-full bg-white" />
              <canvas
                ref={drawCanvasRef}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
              />
            </div>
          </div>
        </div>
      )}
    </PdfShell>
  );
}
