"use client";

import { CheckCircle2, Download } from "lucide-react";
import { formatBytes, formatDuration, triggerBlobDownload } from "@/lib/media-utils";

interface PdfResultCardProps {
  blob: Blob;
  filename: string;
  title?: string;
  meta?: string;
  durationMs?: number;
  notes?: string[];
  buttonLabel?: string;
}

export function PdfResultCard({
  blob,
  filename,
  title,
  meta,
  durationMs,
  notes,
  buttonLabel = "Download",
}: PdfResultCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>
          {title ?? "Ready"}
          {typeof durationMs === "number" ? ` (${formatDuration(durationMs)})` : ""}
        </span>
      </div>
      <div className="space-y-0.5 text-[11px]">
        <p className="truncate font-mono text-zinc-200">{filename}</p>
        <p className="text-zinc-400">
          {meta ? `${meta} · ` : ""}
          {formatBytes(blob.size)}
        </p>
      </div>
      {notes && notes.length > 0 && (
        <ul className="space-y-1 text-[11px] text-amber-200/90">
          {notes.map((n, i) => (
            <li key={i}>• {n}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => triggerBlobDownload(blob, filename)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
      >
        <Download className="h-3.5 w-3.5" />
        {buttonLabel}
      </button>
    </div>
  );
}
