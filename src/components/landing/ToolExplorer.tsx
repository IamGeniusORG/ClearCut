"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { getManifestStats, TOOL_MANIFEST, type ManifestTool } from "@clearcut/core";

type FilterKey = "all" | "image" | "pdf" | "cli-ready" | "raster" | "web-only" | "ai";

function badgeFor(tool: ManifestTool): { label: string; className: string } {
  if (tool.tier === "tier1-pure") {
    return {
      label: "CLI Ready",
      className: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
    };
  }
  if (tool.cliPartialCommand) {
    return {
      label: "SVG CLI · Raster v3.1",
      className: "border-teal-500/35 bg-teal-500/10 text-teal-300",
    };
  }
  if (tool.tier === "ai-addon") {
    return {
      label: "AI Add-on",
      className: "border-violet-500/35 bg-violet-500/10 text-violet-300",
    };
  }
  if (tool.tier === "tier2-raster") {
    return {
      label: "CLI v3.1",
      className: "border-sky-500/35 bg-sky-500/10 text-sky-300",
    };
  }
  return {
    label: "Browser",
    className: "border-zinc-700 bg-zinc-900 text-zinc-300",
  };
}

export function ToolExplorer() {
  const stats = useMemo(() => getManifestStats(), []);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");

  const filters: Array<{ id: FilterKey; label: string; count: number }> = [
    { id: "all", label: "All", count: stats.total },
    { id: "image", label: "Image", count: stats.image },
    { id: "pdf", label: "PDF", count: stats.pdf },
    { id: "cli-ready", label: "CLI Ready", count: stats.cliReady + stats.cliPartial },
    { id: "raster", label: "Planned v3.1+", count: stats.rasterPlanned },
    { id: "web-only", label: "Web Only", count: stats.webOnly },
    { id: "ai", label: "AI / On-Device", count: stats.aiAddon },
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOL_MANIFEST.filter((t) => {
      if (filter === "image" && t.suite !== "image") return false;
      if (filter === "pdf" && t.suite !== "pdf") return false;
      if (filter === "cli-ready" && t.tier !== "tier1-pure" && !t.cliPartialCommand) return false;
      if (filter === "raster" && t.tier !== "tier2-raster") return false;
      if (filter === "web-only" && t.tier !== "tier3-web-only") return false;
      if (filter === "ai" && t.tier !== "ai-addon") return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.webRoute.toLowerCase().includes(q) ||
        (t.cliCommand?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [filter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tools">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                filter === f.id
                  ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-300"
                  : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-white"
              }`}
            >
              {f.label} <span className="font-mono opacity-75">({f.count})</span>
            </button>
          ))}
        </div>

        <label className="relative block w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools or flags…"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/60 py-2 pr-3 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
          No tools matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((tool) => {
            const badge = badgeFor(tool);
            return (
              <Link
                key={tool.id}
                href={tool.webRoute}
                className="group flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 transition hover:border-emerald-500/45 hover:bg-zinc-900/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-white transition group-hover:text-emerald-300">
                      {tool.name}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition group-hover:text-emerald-400" />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-[10px]">
                  <span className="font-mono text-zinc-500">
                    {tool.cliCommand ?? tool.cliPartialCommand ?? tool.webRoute}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 font-semibold ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
