"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  FileText,
  Lock,
  Loader2,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";

interface PdfShellProps {
  title: string;
  description: string;
  badge?: string;
  accept?: string;
  acceptedLabel?: string;
  multiple?: boolean;
  hasFiles: boolean;
  onFilesSelected: (files: File[]) => void;
  processing?: boolean;
  progressLabel?: string;
  progressPercent?: number;
  onCancel?: () => void;
  error?: string | null;
  onDismissError?: () => void;
  passwordRequired?: boolean;
  passwordError?: string | null;
  onPasswordSubmit?: (password: string) => void;
  onPasswordCancel?: () => void;
  sidebar?: ReactNode;
  children?: ReactNode;
  emptyTopSlot?: ReactNode;
}

export function PdfShell({
  title,
  description,
  badge,
  accept = "application/pdf,.pdf",
  acceptedLabel = "PDF",
  multiple = false,
  hasFiles,
  onFilesSelected,
  processing = false,
  progressLabel,
  progressPercent,
  onCancel,
  error,
  onDismissError,
  passwordRequired = false,
  passwordError,
  onPasswordSubmit,
  onPasswordCancel,
  sidebar,
  children,
  emptyTopSlot,
}: PdfShellProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");

  const pickFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      onFilesSelected(multiple ? files : [files[0]]);
    },
    [multiple, onFilesSelected]
  );

  // Support Ctrl+V paste across PDF tools
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const items = e.clipboardData?.files;
      if (!items || items.length === 0) return;
      pickFiles(items);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [pickFiles]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      pickFiles(e.dataTransfer.files);
    }
  };

  const handlePasswordForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPasswordSubmit) return;
    onPasswordSubmit(passwordValue);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <SiteHeader subtitle="PDF Suite" showPrivacyBadge={false} />

      <main className="cc-container py-6 sm:py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {title}
              </h1>
              {badge && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-300 uppercase">
                  {badge}
                </span>
              )}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-zinc-400">
              {description}
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-[11px] text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Local in-browser · Zero uploads
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {processing && (
          <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-200">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                <span>{progressLabel || "Processing locally…"}</span>
              </div>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                >
                  Cancel
                </button>
              )}
            </div>
            {typeof progressPercent === "number" && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-900">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-200"
                  style={{
                    width: `${Math.min(100, Math.max(4, progressPercent))}%`,
                  }}
                />
              </div>
            )}
          </div>
        )}

        {emptyTopSlot && !hasFiles && <div className="mb-5">{emptyTopSlot}</div>}

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) pickFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {!hasFiles ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`group flex min-h-[320px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? "border-emerald-400 bg-emerald-500/10"
                : "border-zinc-800 bg-zinc-900/35 hover:border-emerald-500/50 hover:bg-zinc-900/60"
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 transition group-hover:scale-105">
              {dragging ? (
                <FileText className="h-7 w-7" />
              ) : (
                <UploadCloud className="h-7 w-7" />
              )}
            </div>
            <p className="text-base font-semibold text-white">
              Drop {multiple ? "files" : "a file"} here, or click to browse
            </p>
            <p className="mt-1.5 text-xs text-zinc-400">
              Supports <span className="font-mono text-zinc-300">{acceptedLabel}</span>
              {" · "}Paste with <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px]">Ctrl+V</kbd>
            </p>
            <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition group-hover:bg-emerald-400">
              Select {multiple ? "Files" : "File"}
            </span>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`grid grid-cols-1 gap-6 ${
              sidebar ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""
            }`}
          >
            <div className="min-w-0 space-y-4">{children}</div>
            {sidebar && (
              <aside className="h-fit space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-5 lg:sticky lg:top-28">
                {sidebar}
              </aside>
            )}
          </div>
        )}

        {/* Password Prompt Modal */}
        {passwordRequired && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-password-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <form
              onSubmit={handlePasswordForm}
              className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
            >
              <div className="flex items-center gap-2.5 text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                  <Lock className="h-4 w-4" />
                </div>
                <h2 id="pdf-password-title" className="text-base font-bold">
                  Password required
                </h2>
              </div>
              <p className="mt-2 text-xs text-zinc-400">
                This PDF is encrypted. Enter its password to open it locally
                in your browser.
              </p>
              <input
                type="password"
                autoFocus
                value={passwordValue}
                onChange={(e) => setPasswordValue(e.target.value)}
                placeholder="Enter PDF password"
                className="mt-4 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
              />
              {passwordError && (
                <p className="mt-2 text-xs text-rose-400">{passwordError}</p>
              )}
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordValue("");
                    onPasswordCancel?.();
                  }}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  Unlock
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
