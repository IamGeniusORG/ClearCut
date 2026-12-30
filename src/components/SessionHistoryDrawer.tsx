"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Clock,
  Download,
  FileArchive,
  History,
  Loader2,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useSession } from "@/components/SessionProvider";
import { CompareSlider } from "@/components/CompareSlider";
import { getSendToTargets } from "@/lib/tools-registry";
import {
  blobToFile,
  formatBytes,
  formatDuration,
  resolveToolOutputMime,
  triggerBlobDownload,
} from "@/lib/media-utils";
import { buildOutputFilename, createToolZip } from "@/lib/zip-export";
import type { HistoryItem, ToolId } from "@/types/studio";

export function SessionHistoryDrawer() {
  const {
    history,
    historyDrawerOpen,
    setHistoryDrawerOpen,
    removeHistoryItem,
    clearHistory,
    sendToTool,
  } = useSession();

  const [isZipping, setIsZipping] = useState(false);
  const [openSendMenuId, setOpenSendMenuId] = useState<string | null>(null);
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [inspectedId, setInspectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!historyDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !inspectedId) {
        setHistoryDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyDrawerOpen, inspectedId, setHistoryDrawerOpen]);

  if (!historyDrawerOpen) return null;

  const inspectedItem =
    history.find((item) => item.id === inspectedId) ?? null;

  const handleDownloadOne = (item: HistoryItem) => {
    const actualFormat = resolveToolOutputMime(
      item.outputBlob,
      item.outputFormat
    );
    const filename = buildOutputFilename(
      item.name,
      actualFormat,
      undefined,
      item.filenameSuffix
    );
    triggerBlobDownload(item.outputBlob, filename);
  };

  const handleDownloadAll = async () => {
    if (history.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const zipBlob = await createToolZip(
        history.map((item) => ({
          name: item.name,
          blob: item.outputBlob,
          format: item.outputFormat,
          suffix: item.filenameSuffix,
        })),
        "_clearcut"
      );
      triggerBlobDownload(zipBlob, "clearcut_history.zip");
    } finally {
      setIsZipping(false);
    }
  };

  const handleSendOne = (item: HistoryItem, targetToolId: ToolId) => {
    const actualFormat = resolveToolOutputMime(
      item.outputBlob,
      item.outputFormat
    );
    const filename = buildOutputFilename(
      item.name,
      actualFormat,
      undefined,
      item.filenameSuffix
    );
    sendToTool(targetToolId, [blobToFile(item.outputBlob, filename)]);
    setOpenSendMenuId(null);
  };

  const handleSendAll = (targetToolId: ToolId) => {
    const files = history.map((item) => {
      const actualFormat = resolveToolOutputMime(
        item.outputBlob,
        item.outputFormat
      );
      const filename = buildOutputFilename(
        item.name,
        actualFormat,
        undefined,
        item.filenameSuffix
      );
      return blobToFile(item.outputBlob, filename);
    });
    sendToTool(targetToolId, files);
    setBulkSendOpen(false);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Session History"
        onClick={() => setHistoryDrawerOpen(false)}
      >
        <div
          className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 border-b border-zinc-800/80 px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">
                  Session History ({history.length})
                </h2>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Clock className="h-3 w-3 shrink-0 text-zinc-500" />
                Kept in browser memory until you refresh or close this tab.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHistoryDrawerOpen(false)}
              aria-label="Close history"
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Bulk Controls */}
          {history.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 px-5 py-3">
              <button
                type="button"
                disabled={isZipping}
                onClick={handleDownloadAll}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {isZipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileArchive className="h-3.5 w-3.5" />
                )}
                Download ZIP
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBulkSendOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
                >
                  <Send className="h-3.5 w-3.5 text-emerald-400" />
                  Send All
                </button>

                {bulkSendOpen && (
                  <div className="absolute right-0 z-20 mt-1.5 w-48 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl">
                    <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                      Pipe {history.length} item(s) to
                    </p>
                    {getSendToTargets().map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSendAll(tool.id)}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-900 hover:text-emerald-300"
                      >
                        <span>{tool.shortName}</span>
                        <ArrowRight className="h-3 w-3 text-zinc-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={clearHistory}
                aria-label="Clear history"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-4">
            {history.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/20 p-6 text-center">
                <History className="mb-3 h-7 w-7 text-zinc-600" />
                <p className="text-sm font-medium text-zinc-200">
                  No outputs yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Processed images from any ClearCut tool appear here so you can
                  download or send them into another tool.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {history.map((item) => {
                  const targets = getSendToTargets();
                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-3 transition hover:border-zinc-700"
                    >
                      <div className="flex gap-3">
                        <div
                          onClick={() => setInspectedId(item.id)}
                          className="checkerboard h-16 w-16 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-zinc-800"
                        >
                          <img
                            src={item.outputUrl}
                            alt={item.name}
                            className="h-full w-full object-contain p-1"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p
                              title={item.name}
                              className="truncate text-xs font-semibold text-zinc-100"
                            >
                              {item.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeHistoryItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="shrink-0 text-zinc-500 transition hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 font-medium text-zinc-300">
                              {item.toolLabel}
                            </span>
                            {item.metaLabel && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-300">
                                {item.metaLabel}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 font-mono text-[10px] text-zinc-400">
                            {formatBytes(item.sizeBytes)} →{" "}
                            {formatBytes(item.outputSizeBytes)}
                            {item.durationMs !== undefined
                              ? ` • ${formatDuration(item.durationMs)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectedId(item.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Compare
                        </button>

                        <div className="relative flex-1">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSendMenuId((prev) =>
                                prev === item.id ? null : item.id
                              )
                            }
                            className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            <Send className="h-3 w-3" />
                            Send To
                          </button>

                          {openSendMenuId === item.id && (
                            <div className="absolute right-0 bottom-full z-20 mb-1.5 w-44 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl">
                              {targets.map((target) => (
                                <button
                                  key={target.id}
                                  type="button"
                                  onClick={() => handleSendOne(item, target.id)}
                                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-900 hover:text-emerald-300"
                                >
                                  <span>{target.shortName}</span>
                                  <ArrowRight className="h-3 w-3 text-zinc-500" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDownloadOne(item)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          <Download className="h-3 w-3" />
                          Save
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <CompareSlider
        item={
          inspectedItem
            ? {
                id: inspectedItem.id,
                name: inspectedItem.name,
                width: inspectedItem.width,
                height: inspectedItem.height,
                originalUrl: inspectedItem.originalUrl,
                resultUrl: inspectedItem.outputUrl,
                sizeBytes: inspectedItem.sizeBytes,
                outputSizeBytes: inspectedItem.outputSizeBytes,
                durationMs: inspectedItem.durationMs,
                metaLabel: inspectedItem.metaLabel,
              }
            : null
        }
        format={inspectedItem?.outputFormat ?? "image/png"}
        filenameSuffix={inspectedItem?.filenameSuffix ?? "_clearcut"}
        afterLabel={inspectedItem?.toolLabel ?? "Result"}
        onClose={() => setInspectedId(null)}
        onDownload={(id) => {
          const found = history.find((h) => h.id === id);
          if (found) handleDownloadOne(found);
        }}
      />
    </>
  );
}
