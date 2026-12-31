"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  RotateCw,
  Trash2,
} from "lucide-react";
import { renderPdfPageThumbnail } from "@/lib/pdf-ops/pdfjs-loader";

export interface PdfGridPageItem {
  uid: string;
  sourceIndex: number;
  pageIndex: number; // 0-based
  rotation: 0 | 90 | 180 | 270;
  label?: string;
}

interface PdfPageThumbProps {
  doc: PDFDocumentProxy | null;
  item: PdfGridPageItem;
  index: number;
  total: number;
  selected?: boolean;
  selectable?: boolean;
  reorderable?: boolean;
  showRotate?: boolean;
  showDuplicate?: boolean;
  showDelete?: boolean;
  onSelectToggle?: (uid: string) => void;
  onRotate?: (uid: string) => void;
  onDuplicate?: (uid: string) => void;
  onDelete?: (uid: string) => void;
  onMove?: (fromIndex: number, toIndex: number) => void;
  dragIndexRef: React.MutableRefObject<number | null>;
}

function PdfPageThumb({
  doc,
  item,
  index,
  total,
  selected = false,
  selectable = false,
  reorderable = false,
  showRotate = false,
  showDuplicate = false,
  showDelete = false,
  onSelectToggle,
  onRotate,
  onDuplicate,
  onDelete,
  onMove,
  dragIndexRef,
}: PdfPageThumbProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !doc) return;
    let active = true;
    let createdUrl: string | null = null;
    const isMobile =
      typeof window !== "undefined" && window.innerWidth < 640;

    renderPdfPageThumbnail(
      doc,
      item.pageIndex + 1,
      isMobile ? 220 : 300,
      item.rotation
    )
      .then(({ blob }) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setThumbUrl(createdUrl);
      })
      .catch(() => {
        // Leave placeholder card on transient cancel/teardown
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc, item.pageIndex, item.rotation, visible]);

  return (
    <div
      ref={cardRef}
      draggable={reorderable}
      onDragStart={() => {
        if (reorderable) dragIndexRef.current = index;
      }}
      onDragOver={(e) => {
        if (!reorderable) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (!reorderable) return;
        e.preventDefault();
        setDragOver(false);
        const from = dragIndexRef.current;
        dragIndexRef.current = null;
        if (from !== null && from !== index) {
          onMove?.(from, index);
        }
      }}
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-zinc-900/60 transition ${
        dragOver
          ? "border-emerald-400 ring-2 ring-emerald-500/40"
          : selected
            ? "border-emerald-500 ring-1 ring-emerald-500/40"
            : "border-zinc-800 hover:border-zinc-700"
      }`}
    >
      {/* Thumbnail */}
      <button
        type="button"
        disabled={!selectable}
        onClick={() => onSelectToggle?.(item.uid)}
        className={`relative flex aspect-[3/4] w-full items-center justify-center bg-zinc-950 p-2 ${
          selectable ? "cursor-pointer" : "cursor-default"
        }`}
      >
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={`Page ${item.pageIndex + 1}`}
            className="max-h-full max-w-full rounded bg-white object-contain shadow"
          />
        ) : (
          <div className="h-full w-full animate-pulse rounded bg-zinc-800/60" />
        )}

        {selectable && (
          <span
            className={`absolute top-2 left-2 flex h-5 w-5 items-center justify-center rounded-md border text-zinc-950 transition ${
              selected
                ? "border-emerald-400 bg-emerald-400"
                : "border-zinc-600 bg-zinc-950/80 text-transparent"
            }`}
          >
            <Check className="h-3.5 w-3.5" />
          </span>
        )}

        <span className="absolute right-2 bottom-2 rounded bg-zinc-950/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
          {item.label ?? `P.${item.pageIndex + 1}`}
        </span>
      </button>

      {/* Controls */}
      {(reorderable || showRotate || showDuplicate || showDelete) && (
        <div className="flex items-center justify-between gap-1 border-t border-zinc-800/80 bg-zinc-950/70 px-1.5 py-1.5">
          <div className="flex items-center gap-0.5">
            {reorderable && (
              <>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onMove?.(index, index - 1)}
                  aria-label={`Move page ${index + 1} left`}
                  className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === total - 1}
                  onClick={() => onMove?.(index, index + 1)}
                  aria-label={`Move page ${index + 1} right`}
                  className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            {showRotate && (
              <button
                type="button"
                onClick={() => onRotate?.(item.uid)}
                aria-label={`Rotate page ${index + 1} clockwise`}
                className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-emerald-300"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            )}
            {showDuplicate && (
              <button
                type="button"
                onClick={() => onDuplicate?.(item.uid)}
                aria-label={`Duplicate page ${index + 1}`}
                className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-emerald-300"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            {showDelete && (
              <button
                type="button"
                onClick={() => onDelete?.(item.uid)}
                aria-label={`Delete page ${index + 1}`}
                className="rounded p-1 text-zinc-400 transition hover:bg-rose-500/20 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface PdfPageGridProps {
  doc: PDFDocumentProxy | null;
  items: PdfGridPageItem[];
  selectedIds?: Set<string>;
  selectable?: boolean;
  reorderable?: boolean;
  showRotate?: boolean;
  showDuplicate?: boolean;
  showDelete?: boolean;
  onSelectToggle?: (uid: string) => void;
  onRotate?: (uid: string) => void;
  onDuplicate?: (uid: string) => void;
  onDelete?: (uid: string) => void;
  onMove?: (fromIndex: number, toIndex: number) => void;
}

export function PdfPageGrid({
  doc,
  items,
  selectedIds,
  selectable = false,
  reorderable = false,
  showRotate = false,
  showDuplicate = false,
  showDelete = false,
  onSelectToggle,
  onRotate,
  onDuplicate,
  onDelete,
  onMove,
}: PdfPageGridProps) {
  const dragIndexRef = useRef<number | null>(null);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
      {items.map((item, idx) => (
        <PdfPageThumb
          key={item.uid}
          doc={doc}
          item={item}
          index={idx}
          total={items.length}
          selected={selectedIds?.has(item.uid) ?? false}
          selectable={selectable}
          reorderable={reorderable}
          showRotate={showRotate}
          showDuplicate={showDuplicate}
          showDelete={showDelete}
          onSelectToggle={onSelectToggle}
          onRotate={onRotate}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onMove={onMove}
          dragIndexRef={dragIndexRef}
        />
      ))}
    </div>
  );
}
