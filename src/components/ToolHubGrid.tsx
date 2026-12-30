"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Crop,
  Download,
  Eraser,
  EyeOff,
  FileImage,
  FileOutput,
  Maximize2,
  Minimize2,
  RotateCw,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Stamp,
  UploadCloud,
  WandSparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { TOOLS, TOOL_CATEGORIES } from "@/lib/tools-registry";
import type { ToolCategory, ToolIconKey } from "@/types/studio";

function ToolIcon({ icon }: { icon: ToolIconKey }) {
  switch (icon) {
    case "scissors":
      return <Scissors className="h-5 w-5" />;
    case "minimize":
      return <Minimize2 className="h-5 w-5" />;
    case "maximize":
      return <Maximize2 className="h-5 w-5" />;
    case "rotate":
      return <RotateCw className="h-5 w-5" />;
    case "stamp":
      return <Stamp className="h-5 w-5" />;
    case "to-jpg":
      return <FileImage className="h-5 w-5" />;
    case "from-jpg":
      return <FileOutput className="h-5 w-5" />;
    case "crop":
      return <Crop className="h-5 w-5" />;
    case "smile":
      return <Smile className="h-5 w-5" />;
    case "sliders":
      return <SlidersHorizontal className="h-5 w-5" />;
    case "code":
      return <Code2 className="h-5 w-5" />;
    case "upscale":
      return <WandSparkles className="h-5 w-5" />;
    case "blur-face":
      return <EyeOff className="h-5 w-5" />;
    case "eraser":
      return <Eraser className="h-5 w-5" />;
  }
}

export function ToolHubGrid() {
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>("all");

  // Only show category pills that contain at least one shipped tool (plus "All")
  const visibleCategories = useMemo(() => {
    const activeSet = new Set(TOOLS.map((t) => t.category));
    return TOOL_CATEGORIES.filter(
      (cat) => cat.id === "all" || activeSet.has(cat.id)
    );
  }, []);

  const filteredTools = useMemo(() => {
    if (selectedCategory === "all") return TOOLS;
    return TOOLS.filter((tool) => tool.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">
      <SiteHeader showPrivacyBadge />

      <main className="cc-container py-8 sm:py-10">
        {/* Hero */}
        <section className="mx-auto max-w-4xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-[11px] font-medium text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Private · Local-First · In-Browser
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Drop. <span className="text-emerald-400">Edit.</span> Done.
          </h1>
          <p className="mx-auto mt-3 max-w-3xl text-balance text-sm text-zinc-400 sm:text-base">
            Fast, browser-based bulk image tools for everyday workflows.
            Private by design — no uploads, no sign-ups.
          </p>

          {/* Category Filter Pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {visibleCategories.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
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

        {/* Active Tool Cards Grid — uniform cards matching ClearCut's 76-80% centered canvas (5+5+3 on wide desktops) */}
        <section
          aria-label="Available image tools"
          className="mt-8 flex flex-wrap justify-center gap-4 sm:mt-10"
        >
          {filteredTools.map((tool) => (
            <Link
              key={tool.id}
              href={`/${tool.slug}`}
              className="group flex w-full flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-zinc-900/75 sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.67rem)] xl:w-[calc(25%-0.75rem)] 2xl:w-[calc(20%-0.8rem)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border bg-gradient-to-br ${tool.accentClass}`}
                  >
                    <ToolIcon icon={tool.icon} />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {tool.isAi && (
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-300 uppercase">
                        AI
                      </span>
                    )}
                    <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-medium text-zinc-400 capitalize">
                      {tool.category}
                    </span>
                  </div>
                </div>

                <h2 className="mt-4 text-base font-bold tracking-tight text-white group-hover:text-emerald-300">
                  {tool.name}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {tool.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-zinc-800/70 pt-3">
                <span className="font-mono text-[11px] text-zinc-500">
                  {tool.acceptedLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 transition group-hover:translate-x-0.5">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>

        {/* 3-step suite workflow + footer */}
        <section className="mt-10 w-full sm:mt-12">
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <UploadCloud className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">1. Drop</p>
              <p className="mt-1 text-xs text-zinc-400">
                Drop, browse, or paste (Ctrl+V) images in bulk into any tool—no
                login or upload queue.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <Sparkles className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">
                2. Edit &amp; Chain
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Process locally in Web Workers and pipe results across tools via
                Session History without re-uploading.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <Download className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">3. Export</p>
              <p className="mt-1 text-xs text-zinc-400">
                Compare before and after, then download single files or one
                clean ZIP. Refreshing the tab clears memory.
              </p>
            </div>
          </div>

          <footer className="mt-8 flex flex-col items-center gap-3 border-t border-zinc-800/70 pt-5 text-center text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/70" />
              100% local in-browser processing — zero uploads, zero tracking.
            </span>
            <nav
              aria-label="Project links"
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
            >
              <a
                href="https://github.com/IamGeniusORG/ClearCut"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                GitHub
              </a>
              <a
                href="https://github.com/IamGeniusORG/ClearCut/discussions"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                Discussions
              </a>
              <a
                href="https://github.com/IamGeniusORG/ClearCut/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                Report a Bug
              </a>
              <a
                href="https://github.com/IamGeniusORG/ClearCut/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                License (AGPL-3.0)
              </a>
              <a
                href="https://github.com/IamGeniusORG/ClearCut/blob/main/THIRD_PARTY_NOTICES.md"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                Third-Party Notices
              </a>
              <a
                href="https://github.com/IamGeniusORG/ClearCut/blob/main/SECURITY.md"
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-zinc-200"
              >
                Security
              </a>
            </nav>
          </footer>
        </section>
      </main>
    </div>
  );
}
