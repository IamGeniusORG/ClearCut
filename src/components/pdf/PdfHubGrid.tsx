"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  Code2,
  Crop,
  Download,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileStack,
  FileText,
  FormInput,
  GitCompare,
  Hash,
  Images,
  Languages,
  LayoutGrid,
  Lock,
  Minimize2,
  PencilLine,
  PenTool,
  Presentation,
  RotateCw,
  ScanLine,
  ScanText,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stamp,
  Unlock,
  UploadCloud,
  WandSparkles,
  Workflow,
  Wrench,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getShippedPdfTools,
  PDF_TOOL_CATEGORIES,
} from "@/lib/pdf-tools-registry";
import type { PdfToolCategory, PdfToolId } from "@/lib/pdf-ops/types";

function PdfToolIcon({ id }: { id: PdfToolId }) {
  switch (id) {
    case "pdf-merge":
      return <FileStack className="h-5 w-5" />;
    case "pdf-split":
      return <Scissors className="h-5 w-5" />;
    case "pdf-organize":
      return <LayoutGrid className="h-5 w-5" />;
    case "pdf-rotate":
      return <RotateCw className="h-5 w-5" />;
    case "pdf-page-numbers":
      return <Hash className="h-5 w-5" />;
    case "pdf-watermark":
      return <Stamp className="h-5 w-5" />;
    case "pdf-jpg-to-pdf":
      return <Images className="h-5 w-5" />;
    case "pdf-to-jpg":
      return <FileImage className="h-5 w-5" />;
    case "pdf-crop":
      return <Crop className="h-5 w-5" />;
    case "pdf-compress":
      return <Minimize2 className="h-5 w-5" />;
    case "pdf-repair":
      return <Wrench className="h-5 w-5" />;
    case "pdf-sign":
      return <PenTool className="h-5 w-5" />;
    case "pdf-edit":
      return <PencilLine className="h-5 w-5" />;
    case "pdf-redact":
      return <ShieldAlert className="h-5 w-5" />;
    case "pdf-forms":
      return <FormInput className="h-5 w-5" />;
    case "pdf-compare":
      return <GitCompare className="h-5 w-5" />;
    case "pdf-scan":
      return <ScanLine className="h-5 w-5" />;
    case "pdf-to-markdown":
      return <FileCode2 className="h-5 w-5" />;
    case "pdf-workflows":
      return <Workflow className="h-5 w-5" />;
    case "pdf-protect":
      return <Lock className="h-5 w-5" />;
    case "pdf-unlock":
      return <Unlock className="h-5 w-5" />;
    case "pdf-ocr":
      return <ScanText className="h-5 w-5" />;
    case "pdf-to-pdfa":
      return <Archive className="h-5 w-5" />;
    case "pdf-html-to-pdf":
      return <Code2 className="h-5 w-5" />;
    case "pdf-to-word":
    case "pdf-word-to-pdf":
      return <FileText className="h-5 w-5" />;
    case "pdf-to-ppt":
    case "pdf-ppt-to-pdf":
      return <Presentation className="h-5 w-5" />;
    case "pdf-to-excel":
    case "pdf-excel-to-pdf":
      return <FileSpreadsheet className="h-5 w-5" />;
    case "pdf-ai-summarizer":
      return <Sparkles className="h-5 w-5" />;
    case "pdf-translate":
      return <Languages className="h-5 w-5" />;
    default:
      return <WandSparkles className="h-5 w-5" />;
  }
}

function getAccentClass(category: Exclude<PdfToolCategory, "all">): string {
  switch (category) {
    case "organize":
      return "from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-300";
    case "optimize":
      return "from-lime-500/20 to-emerald-500/10 border-lime-500/30 text-lime-300";
    case "edit":
      return "from-sky-500/20 to-cyan-500/10 border-sky-500/30 text-sky-300";
    case "convert":
      return "from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-300";
    case "security":
      return "from-rose-500/20 to-pink-500/10 border-rose-500/30 text-rose-300";
    case "intelligence":
      return "from-violet-500/20 to-fuchsia-500/10 border-violet-500/30 text-violet-300";
    case "workflows":
      return "from-teal-500/20 to-cyan-500/10 border-teal-500/30 text-teal-300";
    default:
      return "from-zinc-700/30 to-zinc-800/20 border-zinc-700 text-zinc-200";
  }
}

export function PdfHubGrid() {
  const [selectedCategory, setSelectedCategory] =
    useState<PdfToolCategory>("all");

  const shippedTools = useMemo(() => getShippedPdfTools(), []);

  const visibleCategories = useMemo(() => {
    const activeSet = new Set(shippedTools.map((t) => t.category));
    return PDF_TOOL_CATEGORIES.filter(
      (cat) => cat.id === "all" || activeSet.has(cat.id)
    );
  }, [shippedTools]);

  const filteredTools = useMemo(() => {
    if (selectedCategory === "all") return shippedTools;
    return shippedTools.filter((tool) => tool.category === selectedCategory);
  }, [selectedCategory, shippedTools]);

  // Tapered centered rows for the full 32-tool view on desktop: 6 + 6 + 6 + 6 + 5 + 3 = 32
  const taperedRows = useMemo(() => {
    const sizes = [6, 6, 6, 6, 5, 3];
    const rows: Array<typeof shippedTools> = [];
    let offset = 0;
    for (const size of sizes) {
      if (offset >= shippedTools.length) break;
      rows.push(shippedTools.slice(offset, offset + size));
      offset += size;
    }
    if (offset < shippedTools.length) {
      rows.push(shippedTools.slice(offset));
    }
    return rows;
  }, [shippedTools]);

  const renderCard = (tool: (typeof shippedTools)[number], className: string) => (
    <Link
      key={tool.id}
      href={`/pdf/${tool.slug}`}
      className={`group flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-4 transition duration-150 hover:-translate-y-0.5 hover:border-emerald-500/45 hover:bg-zinc-900/80 ${className}`}
    >
      <div>
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br [&>svg]:h-[18px] [&>svg]:w-[18px] ${getAccentClass(tool.category)}`}
          >
            <PdfToolIcon id={tool.id} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold leading-snug tracking-tight text-white group-hover:text-emerald-300">
              {tool.name}
            </h2>
            <span className="block text-[10px] font-medium text-zinc-500 capitalize">
              {tool.category}
            </span>
          </div>
        </div>
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
          {tool.description}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/70 pt-2.5">
        <span className="truncate pr-1 font-mono text-[10px] text-zinc-500">
          {tool.acceptedLabel}
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-emerald-400 transition group-hover:translate-x-0.5">
          Open
          <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <SiteHeader subtitle="PDF Suite" showPrivacyBadge />

      <main className="mx-auto w-full max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8 xl:px-10 sm:py-6">
        <section className="mx-auto max-w-4xl text-center">
          <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-0.5 text-[11px] font-medium text-zinc-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            {shippedTools.length} PDF Tools · Local-First · Zero Uploads
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
            Drop. <span className="text-emerald-400">Organize.</span> Done.
          </h1>
          <p className="mx-auto mt-1.5 max-w-3xl text-balance text-xs text-zinc-400 sm:text-sm">
            Fast, browser-based PDF tools powered by{" "}
            <span className="whitespace-nowrap font-mono text-zinc-300">
              pdf-lib
            </span>
            ,{" "}
            <span className="whitespace-nowrap font-mono text-zinc-300">
              PDF.js
            </span>
            ,{" "}
            <span className="whitespace-nowrap font-mono text-zinc-300">
              qpdf WASM
            </span>
            , and{" "}
            <span className="whitespace-nowrap font-mono text-zinc-300">
              Tesseract.js
            </span>
            . Your documents stay on your device.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {visibleCategories.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "border-emerald-400 bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20"
                      : "border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </section>

        {selectedCategory === "all" ? (
          <>
            {/* Desktop tapered pyramid: 6 + 6 + 6 + 6 + 5 + 3 = 32 */}
            <section
              aria-label="Available PDF tools"
              className="mt-6 hidden space-y-3 xl:block"
            >
              {taperedRows.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex justify-center gap-3"
                >
                  {row.map((tool) =>
                    renderCard(tool, "w-[calc((100%-3.75rem)/6)] shrink-0")
                  )}
                </div>
              ))}
            </section>

            {/* Mobile / Tablet compact centered grid */}
            <section
              aria-label="Available PDF tools"
              className="mt-5 flex flex-wrap justify-center gap-2.5 xl:hidden"
            >
              {filteredTools.map((tool) =>
                renderCard(
                  tool,
                  "w-full sm:w-[calc(50%-0.32rem)] md:w-[calc(33.333%-0.42rem)] lg:w-[calc(25%-0.47rem)]"
                )
              )}
            </section>
          </>
        ) : (
          <section
            aria-label="Available PDF tools"
            className="mt-6 flex flex-wrap justify-center gap-2.5"
          >
            {filteredTools.map((tool) =>
              renderCard(
                tool,
                "w-full sm:w-[calc(50%-0.32rem)] md:w-[calc(33.333%-0.42rem)] lg:w-[calc(25%-0.47rem)] xl:w-[calc(18%-0.5rem)]"
              )
            )}
          </section>
        )}

        <section className="mx-auto mt-8 max-w-5xl">
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <UploadCloud className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">1. Open</p>
              <p className="mt-1 text-xs text-zinc-400">
                Drop, browse, or paste PDFs, Office files, and images directly
                from your device—encrypted files prompt locally.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <LayoutGrid className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">
                2. Process Locally
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Runs in Web Workers and lazy WASM modules. External AI APIs are
                strictly opt-in with your own key.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <Download className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">3. Save</p>
              <p className="mt-1 text-xs text-zinc-400">
                Download PDFs, Office docs, Markdown, or ZIP archives cleanly.
                Refresh the tab anytime to clear memory.
              </p>
            </div>
          </div>

          <footer className="mt-8 flex flex-col items-center gap-2 border-t border-zinc-800/70 pt-5 text-center text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/70" />
              Local-first in-browser PDF suite — zero silent uploads, zero tracking.
            </span>
          </footer>
        </section>
      </main>
    </div>
  );
}
