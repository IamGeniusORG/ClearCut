"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FilePlus2,
  Images,
  Trash2,
} from "lucide-react";
import { PdfShell } from "@/components/pdf/PdfShell";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";
import type {
  ImageToPdfItem,
  PdfMarginPreset,
  PdfOrientationPreset,
  PdfPageSizePreset,
} from "@/lib/pdf-ops/jpg-to-pdf";
import {
  resetPdfWorker,
  runImagesToPdf,
} from "@/lib/pdf-ops/pdf-worker-client";
import { buildPdfFilename, bytesToBlob } from "@/lib/pdf-ops/utils";

interface ImgQueueItem {
  id: string;
  file: File;
  previewUrl: string;
}

async function prepareImageForPdf(file: File): Promise<ImageToPdfItem> {
  const mime = file.type.toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return {
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
      mime: "image/jpeg",
    };
  }
  if (mime === "image/png") {
    return {
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
      mime: "image/png",
    };
  }
  // Convert WebP / other browser-decodable raster images to PNG bytes
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.drawImage(bitmap, 0, 0);
  } finally {
    bitmap.close();
  }
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Could not encode ${file.name}.`))),
      "image/png"
    );
  });
  return {
    name: file.name,
    bytes: new Uint8Array(await pngBlob.arrayBuffer()),
    mime: "image/png",
  };
}

export function PdfJpgToPdfWorkspace() {
  const [items, setItems] = useState<ImgQueueItem[]>([]);
  const [pageSize, setPageSize] = useState<PdfPageSizePreset>("a4");
  const [orientation, setOrientation] = useState<PdfOrientationPreset>("auto");
  const [margin, setMargin] = useState<PdfMarginPreset>("small");
  const [fit, setFit] = useState<"contain" | "cover">("contain");
  const [bgHex, setBgHex] = useState("#ffffff");
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    filename: string;
    pageCount: number;
    durationMs: number;
  } | null>(null);
  const addMoreRef = useRef<HTMLInputElement | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const itemsRef = useRef<ImgQueueItem[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const addFiles = (files: File[]) => {
    setError(null);
    setResult(null);
    const images = files.filter(
      (f) =>
        /^image\/(jpeg|jpg|png|webp)$/i.test(f.type) ||
        /\.(jpe?g|png|webp)$/i.test(f.name)
    );
    if (images.length === 0) {
      setError("Please select JPG, PNG, or WebP images.");
      return;
    }
    const next: ImgQueueItem[] = images.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setItems((prev) => [...prev, ...next]);
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setResult(null);
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const removeItem = (id: string) => {
    setResult(null);
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAll = () => {
    for (const item of items) URL.revokeObjectURL(item.previewUrl);
    setItems([]);
    setResult(null);
    setError(null);
  };

  const handleConvert = async () => {
    if (items.length === 0) return;
    setError(null);
    setResult(null);
    setProcessing(true);
    setProgressLabel("Preparing images…");
    setProgressPercent(5);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = performance.now();

    try {
      const prepared: ImageToPdfItem[] = [];
      for (let i = 0; i < items.length; i += 1) {
        prepared.push(await prepareImageForPdf(items[i].file));
      }
      const out = await runImagesToPdf(
        prepared,
        {
          pageSize,
          orientation,
          margin,
          fit,
          backgroundHex: bgHex,
        },
        (current, total) => {
          setProgressLabel(`Embedding image ${current} of ${total}…`);
          setProgressPercent(Math.round((current / total) * 100));
        },
        controller.signal
      );
      setResult({
        blob: bytesToBlob(out.bytes),
        filename: buildPdfFilename(items[0].file.name, "_images", "pdf"),
        pageCount: out.pageCount,
        durationMs: performance.now() - started,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError("Conversion cancelled.");
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to build PDF."
        );
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  return (
    <PdfShell
      title="JPG to PDF"
      description="Combine JPG, PNG, and WebP images into a clean PDF with page size, orientation, and margin controls."
      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
      acceptedLabel="JPG, PNG, WebP"
      multiple
      hasFiles={items.length > 0}
      onFilesSelected={addFiles}
      processing={processing}
      progressLabel={progressLabel}
      progressPercent={progressPercent}
      onCancel={() => {
        abortRef.current?.abort();
        resetPdfWorker();
      }}
      error={error}
      onDismissError={() => setError(null)}
      sidebar={
        <>
          <div className="space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Page Setup</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {(["a4", "letter", "auto"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPageSize(sz)}
                  className={`rounded-lg border py-2 font-semibold uppercase ${
                    pageSize === sz
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            {pageSize !== "auto" && (
              <div className="grid grid-cols-3 gap-1.5">
                {(["auto", "portrait", "landscape"] as const).map((ori) => (
                  <button
                    key={ori}
                    type="button"
                    onClick={() => setOrientation(ori)}
                    className={`rounded-lg border py-2 font-semibold capitalize ${
                      orientation === ori
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-zinc-800 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    {ori}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {(["none", "small", "large"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMargin(m)}
                  className={`rounded-lg border py-2 font-semibold capitalize ${
                    margin === m
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300"
                  }`}
                >
                  {m === "none" ? "No margin" : m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-zinc-300">
                Fit
                <select
                  value={fit}
                  onChange={(e) => setFit(e.target.value as "contain" | "cover")}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-white"
                >
                  <option value="contain">Fit inside</option>
                  <option value="cover">Fill page</option>
                </select>
              </label>
              <label className="text-zinc-300">
                Background
                <input
                  type="color"
                  value={bgHex}
                  onChange={(e) => setBgHex(e.target.value)}
                  className="mt-1 h-[34px] w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-0.5"
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            disabled={processing || items.length === 0}
            onClick={handleConvert}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Images className="h-4 w-4" />
            Create PDF ({items.length})
          </button>

          {result && (
            <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Built in {formatDuration(result.durationMs)}
              </div>
              <p className="text-[11px] text-zinc-300">
                {result.pageCount} pages · {formatBytes(result.blob.size)}
              </p>
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.blob, result.filename)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={clearAll}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
          >
            Clear all
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-zinc-400">
          {items.length} image{items.length === 1 ? "" : "s"} queued
        </span>
        <input
          ref={addMoreRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(Array.from(e.target.files));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => addMoreRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-emerald-500/50"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          Add images
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item, idx) => (
          <div
            key={item.id}
            draggable
            onDragStart={() => {
              dragIndexRef.current = idx;
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = dragIndexRef.current;
              dragIndexRef.current = null;
              if (from !== null && from !== idx) moveItem(from, idx);
            }}
            className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60"
          >
            <div className="relative flex aspect-[3/4] items-center justify-center bg-zinc-950 p-2">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                className="max-h-full max-w-full rounded object-contain"
              />
              <span className="absolute right-2 bottom-2 rounded bg-zinc-950/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                #{idx + 1}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-950/70 px-1.5 py-1.5">
              <div className="flex gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, idx - 1)}
                  aria-label="Move left"
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveItem(idx, idx + 1)}
                  aria-label="Move right"
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </PdfShell>
  );
}
