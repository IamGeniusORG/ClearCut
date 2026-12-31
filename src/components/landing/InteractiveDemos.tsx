"use client";

import { useMemo, useState } from "react";
import { FileImage, FileText, Terminal } from "lucide-react";
import { parsePageRangeGroups } from "@clearcut/core";
import { CopyButton } from "@/components/landing/CopyButton";

type DemoTab = "summary" | "compress" | "splitter" | "svg" | "json";

const SAMPLE_SVG = `<!-- ClearCut brand icon sample -->
<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
  <!-- Outer badge -->
  <rect x="4" y="4" width="88" height="88" rx="22" fill="#10b981" fill-opacity="0.16" stroke="#10b981" stroke-width="2.000" />
  <!-- Inner mark -->
  <path d="M 64.000 32.000 A 22.000 22.000 0 1 0 64.000 64.000" stroke="#10b981" stroke-width="6.500" stroke-linecap="round" />
  <circle cx="48.000" cy="48.000" r="8.000" fill="#10b981" />
</svg>`;

const SAMPLE_JSON = `{
  "ok": true,
  "command": "pdf compress",
  "dryRun": false,
  "inputs": [
    "C:/docs/q1-board-deck.pdf"
  ],
  "outputs": [
    {
      "path": "C:/docs/q1-board-deck_compressed.pdf",
      "bytes": 114820,
      "note": "160940 B -> 114820 B"
    }
  ],
  "warnings": [],
  "durationMs": 64
}`;

const TABS: Array<{ id: DemoTab; label: string }> = [
  { id: "summary", label: "PDF Summary" },
  { id: "compress", label: "Compress PDF / Image" },
  { id: "splitter", label: "Page-Range Splitter" },
  { id: "svg", label: "SVG Optimizer" },
  { id: "json", label: "CLI JSON Output" },
];

export function InteractiveDemos() {
  const [tab, setTab] = useState<DemoTab>("summary");
  const [rangeExpr, setRangeExpr] = useState("1-3, 5, 7-8");
  const [summaryCount, setSummaryCount] = useState(3);
  const [compressTarget, setCompressTarget] = useState<"pdf" | "svg">("pdf");
  const [stripComments, setStripComments] = useState(true);
  const [collapseWhitespace, setCollapseWhitespace] = useState(true);
  const [trimPrecision, setTrimPrecision] = useState(true);

  const splitPreview = useMemo(
    () => parsePageRangeGroups(rangeExpr, 8),
    [rangeExpr]
  );

  const pageGroupMap = useMemo(() => {
    const map = new Map<number, number>();
    splitPreview.groups.forEach((group, groupIdx) => {
      for (const zeroIdx of group) {
        if (!map.has(zeroIdx)) map.set(zeroIdx, groupIdx);
      }
    });
    return map;
  }, [splitPreview.groups]);

  const optimizedSvg = useMemo(() => {
    let out = SAMPLE_SVG;
    if (stripComments) out = out.replace(/<!--[\s\S]*?-->/g, "");
    if (trimPrecision) out = out.replace(/(\d+)\.000\b/g, "$1").replace(/(\d+\.\d)00\b/g, "$1");
    if (collapseWhitespace) {
      out = out.replace(/\r?\n\s*/g, "").replace(/\s{2,}/g, " ").replace(/>\s+</g, "><").trim();
    }
    return out;
  }, [stripComments, collapseWhitespace, trimPrecision]);

  const origBytes = SAMPLE_SVG.length;
  const optBytes = optimizedSvg.length;
  const savedPct = Math.max(0, Math.round(((origBytes - optBytes) / origBytes) * 100));

  const summaryBullets = [
    "All processing runs locally inside tab memory (blob: URLs) or on local disk via clearcut-cli.",
    "Core PDF and SVG operations make zero network requests and never upload user documents.",
    "qpdf lossless compression keeps original bytes if the recompressed file is not smaller.",
    "Tesseract OCR downloads language data once and caches it locally unless --offline is set.",
    "Opt-in BYO LLM summarization requires an explicit HTTPS (or localhost) endpoint and API key.",
  ].slice(0, summaryCount);

  const splitCmd = `clearcut pdf split handbook.pdf --mode ranges --ranges "${rangeExpr.trim() || "1-3"}" --out-dir ./chapters --json`;

  const agentConversation = (() => {
    if (tab === "summary") {
      return {
        attachment: { name: "annual-report.pdf", meta: "14 pages · 1.8 MB", isImage: false },
        prompt: `Summarize this PDF in ${summaryCount} bullet points locally — no external APIs.`,
        skillNote: "clearcut skill → offline TF extractive summary (--offline)",
        cmd: `clearcut pdf summarize annual-report.pdf --max-sentences ${summaryCount} --offline --json`,
        lines: summaryBullets.map((b) => `• ${b}`),
        footer: "Saved annual-report_summary.md · 0 bytes uploaded",
      };
    }
    if (tab === "compress") {
      if (compressTarget === "pdf") {
        return {
          attachment: { name: "q1-board-deck.pdf", meta: "12 pages · 160.9 KB", isImage: false },
          prompt: "Compress this PDF losslessly without overwriting the original.",
          skillNote: "clearcut skill → qpdf object-stream cleanup + keep-original safeguard",
          cmd: "clearcut pdf compress q1-board-deck.pdf --dry-run && clearcut pdf compress q1-board-deck.pdf --json",
          lines: [
            "Checking encryption & page count via `clearcut info`...",
            "Lossless qpdf optimization: 160.9 KB → 114.8 KB (-28.7%)",
            "Original file untouched; atomic write completed.",
          ],
          footer: "Saved q1-board-deck_compressed.pdf · Exit 0",
        };
      }
      return {
        attachment: { name: "hero-mark.svg", meta: "Vector SVG · 442 B", isImage: true },
        prompt: "Compress this pasted SVG for our README and keep viewBox intact.",
        skillNote: "clearcut skill → SVGO multipass with viewBox preservation",
        cmd: "clearcut image compress-svg hero-mark.svg -o hero-mark_compressed.svg --json",
        lines: [
          "Stripped comments & redundant decimals safely.",
          `Preserved viewBox="0 0 96 96" · ${origBytes} B → ${optBytes} B (-${savedPct}%).`,
          "Note: raster PNG/JPG/WebP CLI support lands in v3.1 (use /compress in browser now).",
        ],
        footer: "Saved hero-mark_compressed.svg · Exit 0",
      };
    }
    if (tab === "splitter") {
      return {
        attachment: { name: "handbook.pdf", meta: "8 pages · 920 KB", isImage: false },
        prompt: `Split handbook.pdf into separate files for pages ${rangeExpr.trim() || "1-3"}.`,
        skillNote: "clearcut skill → validated 1-based page range groups",
        cmd: splitCmd,
        lines: splitPreview.error
          ? [`Error (exit 2): ${splitPreview.error}`]
          : splitPreview.groups.map(
              (g, i) => `handbook_part_${i + 1}.pdf → pages ${g.map((n) => n + 1).join(", ")}`
            ),
        footer: splitPreview.error ? "Fix range expression" : `${splitPreview.groups.length} file(s) ready in ./chapters`,
      };
    }
    if (tab === "svg") {
      return {
        attachment: { name: "brand-icon.svg", meta: `Vector SVG · ${origBytes} B`, isImage: true },
        prompt: "Optimize this SVG icon without breaking responsive scaling.",
        skillNote: "clearcut skill → SVGO multipass + ensureViewBox()",
        cmd: "clearcut image compress-svg brand-icon.svg -o brand-icon_compressed.svg --json",
        lines: [
          `Before: ${origBytes} bytes`,
          `After:  ${optBytes} bytes (-${savedPct}%)`,
          "viewBox preserved · keep-original safeguard active",
        ],
        footer: "Saved brand-icon_compressed.svg · Exit 0",
      };
    }
    return {
      attachment: { name: "q1-board-deck.pdf", meta: "12 pages · 160.9 KB", isImage: false },
      prompt: "Compress q1-board-deck.pdf and give me structured JSON metadata.",
      skillNote: "clearcut skill → strict stdout JSON, warnings on stderr",
      cmd: "clearcut pdf compress q1-board-deck.pdf --json",
      lines: [
        "ok: true · command: \"pdf compress\"",
        "outputs[0].bytes: 114820 · warnings: []",
        "Deterministic exit codes 0–5 for scripts & agents.",
      ],
      footer: "Exit 0 · 64 ms · local disk only",
    };
  })();

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Interactive ClearCut agent demos"
        className="flex gap-1 overflow-x-auto border-b border-zinc-800/80 pb-px"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 cursor-pointer border-b-2 px-4 py-2.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              tab === t.id
                ? "border-emerald-400 text-white"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left interactive playground */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-6">
          {tab === "summary" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">Offline PDF Summary preview</p>
                  <p className="text-[11px] text-zinc-400">
                    Choose bullet count — extractive TF scoring runs locally with zero API calls.
                  </p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                  --offline safe
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-zinc-300">
                <label htmlFor="summary-bullets" className="shrink-0 font-mono text-[11px] text-zinc-400">
                  --max-sentences {summaryCount}
                </label>
                <input
                  id="summary-bullets"
                  type="range"
                  min={2}
                  max={5}
                  value={summaryCount}
                  onChange={(e) => setSummaryCount(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <ul className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-300">
                {summaryBullets.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-zinc-500">
                Output file: <code className="font-mono text-zinc-300">annual-report_summary.md</code> · Opt-in BYO HTTPS/localhost API also supported.
              </p>
            </div>
          )}

          {tab === "compress" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white">Drop / paste file type</p>
                <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setCompressTarget("pdf")}
                    className={`cursor-pointer rounded-md px-3 py-1 transition ${compressTarget === "pdf" ? "bg-emerald-500 text-zinc-950" : "text-zinc-400 hover:text-white"}`}
                  >
                    PDF (qpdf)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompressTarget("svg")}
                    className={`cursor-pointer rounded-md px-3 py-1 transition ${compressTarget === "svg" ? "bg-emerald-500 text-zinc-950" : "text-zinc-400 hover:text-white"}`}
                  >
                    Image / SVG
                  </button>
                </div>
              </div>

              {compressTarget === "pdf" ? (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-300">q1-board-deck.pdf</span>
                    <span className="font-mono font-semibold text-emerald-300">-28.7%</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between text-zinc-400">
                      <span>Before</span>
                      <span className="font-mono">160.9 KB</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full w-full rounded-full bg-zinc-500" />
                    </div>
                    <div className="flex justify-between text-emerald-300">
                      <span>After (lossless qpdf)</span>
                      <span className="font-mono">114.8 KB</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full w-[71%] rounded-full bg-emerald-500" />
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Keep-original safeguard prevents ever returning a larger PDF.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-300">hero-mark.svg</span>
                    <span className="font-mono font-semibold text-emerald-300">-{savedPct}%</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    CLI v3.0.0 runs SVGO directly on SVGs (<code className="font-mono text-zinc-200">clearcut image compress-svg</code>). For PNG, JPG, WebP, and animated GIFs, use{" "}
                    <span className="font-mono text-emerald-300">/compress</span> in the browser today (Node <code className="font-mono text-zinc-200">sharp</code> engine arrives in v3.1.0).
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === "splitter" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">8-page PDF preview</p>
                  <p className="text-[11px] text-zinc-400">
                    Type ranges like <code className="font-mono text-zinc-200">1-3, 5, 7-8</code> — pure React, zero WASM.
                  </p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                  {splitPreview.error ? "Invalid" : `${splitPreview.groups.length} group(s)`}
                </span>
              </div>

              <input
                type="text"
                value={rangeExpr}
                onChange={(e) => setRangeExpr(e.target.value)}
                aria-label="Page range expression"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                placeholder="1-3, 5, 7-8"
              />

              {splitPreview.error && (
                <p className="text-xs text-rose-400">{splitPreview.error}</p>
              )}

              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {Array.from({ length: 8 }, (_, idx) => {
                  const group = pageGroupMap.get(idx);
                  const active = group !== undefined;
                  return (
                    <div
                      key={idx}
                      className={`flex aspect-[3/4] flex-col items-center justify-center rounded-lg border font-mono text-xs transition ${
                        active
                          ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-500"
                      }`}
                    >
                      <span className="font-semibold">{idx + 1}</span>
                      {active && (
                        <span className="mt-0.5 text-[10px] text-emerald-400/90">
                          P{group + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "svg" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white">Live SVG minification preview</p>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                  {origBytes} B → {optBytes} B (-{savedPct}%)
                </span>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-zinc-300">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={stripComments} onChange={(e) => setStripComments(e.target.checked)} className="accent-emerald-500" />
                  Strip comments
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={trimPrecision} onChange={(e) => setTrimPrecision(e.target.checked)} className="accent-emerald-500" />
                  Trim decimals
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={collapseWhitespace} onChange={(e) => setCollapseWhitespace(e.target.checked)} className="accent-emerald-500" />
                  Collapse whitespace
                </label>
              </div>

              <pre className="max-h-40 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                {optimizedSvg}
              </pre>
            </div>
          )}

          {tab === "json" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white">Structured `--json` contract</p>
                <CopyButton text={SAMPLE_JSON} compact />
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300/95">
                {SAMPLE_JSON}
              </pre>
              <p className="text-[11px] text-zinc-400">
                Exit codes: <code className="font-mono text-zinc-200">0</code> ok ·{" "}
                <code className="font-mono text-zinc-200">1</code> runtime ·{" "}
                <code className="font-mono text-zinc-200">2</code> usage ·{" "}
                <code className="font-mono text-zinc-200">3</code> password ·{" "}
                <code className="font-mono text-zinc-200">4</code> missing pack/offline ·{" "}
                <code className="font-mono text-zinc-200">5</code> output exists
              </p>
            </div>
          )}
        </div>

        {/* Right paired "Your coding agent" session showing pasted file + skill invocation */}
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-950 p-5 lg:col-span-6">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Your coding agent
              </span>
              <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                Claude Code · Codex · Antigravity
              </span>
            </div>

            {/* Simulated user message with pasted file attachment chip */}
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
              <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-[11px]">
                {agentConversation.attachment.isImage ? (
                  <FileImage className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-emerald-400" />
                )}
                <span className="font-mono font-semibold text-zinc-200">
                  {agentConversation.attachment.name}
                </span>
                <span className="text-zinc-500">{agentConversation.attachment.meta}</span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-100">
                {agentConversation.prompt}
              </p>
            </div>

            {/* Agent tool invocation block */}
            <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 font-mono text-[11px]">
              <p className="flex items-center gap-1.5 text-zinc-400">
                <Terminal className="h-3 w-3 text-emerald-400" />
                <span>{agentConversation.skillNote}</span>
              </p>
              <p className="break-all text-emerald-300">$ {agentConversation.cmd}</p>
            </div>

            {/* Agent reply block */}
            <div className="space-y-1 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs leading-relaxed text-zinc-200">
              {agentConversation.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800/70 pt-3">
            <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-emerald-300">
              ✓ {agentConversation.footer}
            </p>
            <CopyButton text={agentConversation.cmd} compact label="Copy command" />
          </div>
        </div>
      </div>
    </div>
  );
}
