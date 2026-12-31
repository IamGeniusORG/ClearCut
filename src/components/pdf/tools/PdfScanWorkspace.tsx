"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ScanLine, Trash2 } from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { PdfResultCard } from "@/components/pdf/PdfResultCard";
import { imagesToPdf } from "@/lib/pdf-ops/jpg-to-pdf";
import { bytesToBlob } from "@/lib/pdf-ops/utils";

type ScanFilter = "color" | "grayscale" | "bw";

interface ScanPage {
  id: string;
  previewUrl: string;
  jpegBytes: Uint8Array;
}

async function applyScanFilter(
  source: ImageBitmap | HTMLVideoElement,
  w: number,
  h: number,
  filter: ScanFilter
): Promise<{ jpegBytes: Uint8Array; previewUrl: string }> {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.filter =
    filter === "bw"
      ? "grayscale(1) contrast(1.85) brightness(1.08)"
      : filter === "grayscale"
        ? "grayscale(1) contrast(1.2)"
        : "contrast(1.12) saturate(1.08)";
  ctx.drawImage(source, 0, 0, w, h);
  ctx.filter = "none";

  const blob = await new Promise<Blob>((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Encode failed."))), "image/jpeg", 0.88);
  });
  return {
    jpegBytes: new Uint8Array(await blob.arrayBuffer()),
    previewUrl: URL.createObjectURL(blob),
  };
}

export function PdfScanWorkspace() {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [filter, setFilter] = useState<ScanFilter>("bw");
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; filename: string; durationMs: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pagesRef = useRef<ScanPage[]>([]);

  useEffect(() => { pagesRef.current = pages; }, [pages]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      for (const p of pagesRef.current) URL.revokeObjectURL(p.previewUrl);
    };
  }, []);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setError("Camera access denied or unavailable. You can still drop/upload photos below.");
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const captureFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const processed = await applyScanFilter(v, v.videoWidth, v.videoHeight, filter);
    setPages((prev) => [...prev, { id: crypto.randomUUID(), ...processed }]);
    setResult(null);
  };

  const addFiles = async (files: File[]) => {
    setError(null);
    setResult(null);
    for (const file of files) {
      const bitmap = await createImageBitmap(file);
      const processed = await applyScanFilter(bitmap, bitmap.width, bitmap.height, filter);
      bitmap.close();
      setPages((prev) => [...prev, { id: crypto.randomUUID(), ...processed }]);
    }
  };

  const buildPdf = async () => {
    if (pages.length === 0) return;
    setProcessing(true);
    const started = performance.now();
    try {
      const out = await imagesToPdf(
        pages.map((p, i) => ({ name: `scan_${i + 1}.jpg`, bytes: p.jpegBytes, mime: "image/jpeg" })),
        { pageSize: "a4", orientation: "auto", margin: "small", fit: "contain", backgroundHex: "#ffffff" }
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: "clearcut_scan.pdf",
        durationMs: performance.now() - started,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to build scan PDF.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="Scan to PDF"
      description="Capture documents from your camera or upload photos with B&W/contrast enhancement into a multi-page PDF."
      accept="image/jpeg,image/png,image/webp"
      acceptedLabel="Camera / JPG, PNG, WebP"
      multiple
      hasFiles={pages.length > 0 || cameraActive}
      onFilesSelected={(files) => void addFiles(files)}
      processing={processing}
      error={error}
      onDismissError={() => setError(null)}
      emptyTopSlot={
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => void startCamera()} className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25">
            <Camera className="h-4 w-4" /> Start Camera Scanner
          </button>
          <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs">
            {(["bw", "grayscale", "color"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-lg px-2.5 py-1 font-semibold uppercase ${filter === f ? "bg-emerald-500 text-zinc-950" : "text-zinc-400"}`}>
                {f}
              </button>
            ))}
          </div>
        </div>
      }
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Scan Filter</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {(["bw", "grayscale", "color"] as const).map((f) => (
                <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-lg border py-2 font-semibold uppercase ${filter === f ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-800 bg-zinc-950 text-zinc-300"}`}>
                  {f}
                </button>
              ))}
            </div>
            {cameraActive ? (
              <div className="flex gap-2">
                <button type="button" onClick={() => void captureFrame()} className="flex-1 rounded-xl bg-emerald-500 py-2 font-semibold text-zinc-950 hover:bg-emerald-400">Capture Page</button>
                <button type="button" onClick={stopCamera} className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-300">Stop</button>
              </div>
            ) : (
              <button type="button" onClick={() => void startCamera()} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2 font-semibold text-zinc-200 hover:border-emerald-500/50">
                <Camera className="h-3.5 w-3.5" /> Open Camera
              </button>
            )}
          </div>
          <button type="button" disabled={processing || pages.length === 0} onClick={() => void buildPdf()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50">
            <ScanLine className="h-4 w-4" />
            Save Scan PDF ({pages.length})
          </button>
          {result && <PdfResultCard blob={result.blob} filename={result.filename} meta={`${pages.length} scanned page${pages.length === 1 ? "" : "s"}`} durationMs={result.durationMs} buttonLabel="Download PDF" />}
        </>
      }
    >
      {cameraActive && (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black">
          <video ref={videoRef} playsInline muted className="max-h-[55vh] w-full object-contain" />
        </div>
      )}
      {pages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {pages.map((p, idx) => (
            <div key={p.id} className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
              <img src={p.previewUrl} alt={`Scan ${idx + 1}`} className="aspect-[3/4] w-full bg-white object-contain p-1" />
              <div className="flex items-center justify-between border-t border-zinc-800 px-2 py-1.5 text-[11px]">
                <span className="font-mono text-zinc-300">Page {idx + 1}</span>
                <button type="button" onClick={() => setPages((prev) => { const t = prev.find((x) => x.id === p.id); if (t) URL.revokeObjectURL(t.previewUrl); return prev.filter((x) => x.id !== p.id); })} className="text-zinc-500 hover:text-rose-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PdfShell>
  );
}
