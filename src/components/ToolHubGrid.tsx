"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  Maximize2,
  Minimize2,
  RotateCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stamp,
  UploadCloud,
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

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Enter. <span className="text-emerald-400">Cut.</span> Leave.
          </h1>
          <p className="mt-3 text-sm text-zinc-400 sm:text-base">
            Fast, privacy-first bulk image tools running directly in your
            browser. Zero uploads, zero waiting, zero sleeping servers.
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

        {/* Active Tool Cards Grid */}
        <section
          aria-label="Available image tools"
          className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filteredTools.map((tool) => (
            <Link
              key={tool.id}
              href={`/${tool.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-zinc-900/75"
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

        {/* Subtle 3-step summary + upcoming suite note */}
        <section className="mx-auto mt-12 max-w-4xl">
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <UploadCloud className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">1. Enter</p>
              <p className="mt-1 text-xs text-zinc-400">
                Drop, browse, or paste images in bulk into any tool.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <Sparkles className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">2. Cut</p>
              <p className="mt-1 text-xs text-zinc-400">
                Chain results across tools via Session History without
                re-uploading.
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/30 p-4">
              <Download className="mb-2 h-4 w-4 text-emerald-400" />
              <p className="text-xs font-semibold text-zinc-100">3. Leave</p>
              <p className="mt-1 text-xs text-zinc-400">
                Download single files or one clean ZIP—nothing hits a server.
              </p>
            </div>
          </div>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-zinc-500">
            <ShieldCheck className="h-3.5 w-3.5 text-zinc-600" />
            More local-first tools (format converters, cropper, meme generator,
            photo editor, AI upscale &amp; face blur) are planned next.
          </p>
        </section>
      </main>
    </div>
  );
}
