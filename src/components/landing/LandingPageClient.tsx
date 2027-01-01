"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileCode2,
  FolderLock,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { getManifestStats, TOOL_MANIFEST } from "@clearcut/core";
import { CopyButton } from "@/components/landing/CopyButton";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";

const RAIL_SECTIONS = [
  { id: "setup", label: "Set up ClearCut" },
  { id: "how-it-works", label: "How it works" },
  { id: "workflows", label: "Workflows" },
  { id: "tools", label: "Tools" },
  { id: "privacy", label: "Privacy & Limits" },
] as const;

const SKILL_INSTALL_CMD = "npx skills add IamGeniusORG/ClearCut -g";
const AGENT_SETUP_PROMPT =
  "Install the ClearCut Agent Skill using `npx skills add IamGeniusORG/ClearCut -g`, verify Node.js >= 20.9.0, run `clearcut list --json` once clearcut-cli is installed, and tell me in plain English which local PDF and image tasks you can now run offline.";

type OsTab = "powershell" | "macos" | "linux";

const OS_SNIPPETS: Record<OsTab, string> = {
  powershell: `npx skills add IamGeniusORG/ClearCut -g\nclearcut info .\\report.pdf --json`,
  macos: `npx skills add IamGeniusORG/ClearCut -g\nclearcut info ./report.pdf --json`,
  linux: `npx skills add IamGeniusORG/ClearCut -g\nclearcut info ./report.pdf --json`,
};

export function LandingPageClient() {
  const stats = getManifestStats();
  const [osTab, setOsTab] = useState<OsTab>("powershell");
  const [activeId, setActiveId] = useState<string>("setup");

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY < 160) setActiveId("setup");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 160) {
          setActiveId("setup");
          return;
        }
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target.id) setActiveId(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0.05 }
    );
    for (const s of RAIL_SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <LandingHeader />

      <div className="relative">
        {/* Atmospheric Obsidian / Paper CSS Backdrop (zero video/WASM/external assets) */}
        <div
          aria-hidden="true"
          className="cc-hero-backdrop pointer-events-none absolute inset-x-0 top-0 h-[620px]"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 xl:flex xl:gap-12">
          {/* Main Editorial Column */}
          <main className="min-w-0 flex-1">
            {/* 1. Hero + Instant Dual-Audience Fork */}
            <section className="pt-14 pb-16 sm:pt-20 sm:pb-20">
              <div className="mx-auto max-w-4xl text-center">
                <Link
                  href="#setup"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3.5 py-1 text-xs text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>v3.0.0 · 46 Local-First Tools · CLI &amp; Agent Skill</span>
                  <ArrowRight className="h-3 w-3 text-emerald-400" />
                </Link>

                <h1 className="font-editorial mt-7 text-5xl leading-[1.03] font-medium tracking-[-0.03em] text-white sm:text-6xl lg:text-7xl">
                  Drop. Edit. Done.
                  <span className="mt-2 block text-3xl text-zinc-300 italic sm:text-4xl lg:text-5xl">
                    For browsers and coding agents.
                  </span>
                </h1>

                <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                  46 local-first Image &amp; PDF tools — compress, merge, split, OCR,
                  encrypt, summarize, and edit with zero server uploads, zero accounts,
                  and zero paywalls.
                </p>

                {/* Dual CTA Row */}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/image"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    Image Suite (14)
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/pdf"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    PDF Suite (32)
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="#setup"
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
                  >
                    <Terminal className="h-4 w-4 text-emerald-400" />
                    CLI &amp; Skill
                  </Link>
                </div>

                {/* Compact ecc.tools-style Install Bar */}
                <div className="mx-auto mt-9 max-w-2xl rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3 text-left shadow-sm">
                  <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-zinc-400">
                    <span>Install the open Agent Skill · Claude Code, Codex, Antigravity &amp; OpenCode</span>
                    <span className="hidden font-mono text-zinc-500 sm:inline">Node 22.20+</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
                    <code className="truncate font-mono text-xs text-emerald-300">
                      $ {SKILL_INSTALL_CMD}
                    </code>
                    <CopyButton text={SKILL_INSTALL_CMD} compact />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 px-1">
                    {["Claude Code", "Codex", "Antigravity", "OpenCode", "70+ agents"].map((agent) => (
                      <Link
                        key={agent}
                        href="/get-started#choose-agent"
                        className="rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                      >
                        {agent}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Strictly Grounded Fact Strip */}
                <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-800/70 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    { value: String(stats.total), label: "Total Tools" },
                    { value: String(stats.image), label: "Image Suite" },
                    { value: String(stats.pdf), label: "PDF Suite" },
                    { value: String(stats.cliReady), label: "Tier 1 CLI Ready" },
                    { value: "0", label: "Server Uploads" },
                    { value: "AGPL-3.0", label: "Open Source" },
                  ].map((item) => (
                    <div key={item.label} className="bg-zinc-950 px-4 py-3.5 text-center">
                      <div className="font-mono text-lg font-bold tracking-tight text-white">
                        {item.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 2. Two-Column Setup Split (rea.tools style) */}
            <section id="setup" className="scroll-mt-24 border-t border-zinc-800/70 py-16">
              <div className="mb-8">
                <p className="font-mono text-xs font-medium tracking-wider text-emerald-400 uppercase">
                  Set up ClearCut
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-white sm:text-4xl">
                  Two ways to run the exact same tools.
                </h2>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {/* Everyday Users Card */}
                <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                        <Sparkles className="h-4 w-4 text-emerald-400" />
                        For everyday users
                      </span>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        No install
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-400">
                      Open the website, drop your file, and download the result. No terminal,
                      no sign-ups, and no hopping between ad-heavy single-tool sites.
                    </p>
                    <ul className="space-y-2 text-xs text-zinc-300">
                      <li className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Runs in tab memory via Web Workers, WebGPU &amp; WASM
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Chain tools using Session History &amp; Send To...
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        All 46 Image &amp; PDF tools live today
                      </li>
                    </ul>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-2.5">
                    <Link
                      href="/image"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                    >
                      Open Image Suite
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href="/pdf"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition hover:border-emerald-500/60"
                    >
                      Open PDF Suite
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Coding Agents & Terminal Card */}
                <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                        <Terminal className="h-4 w-4 text-emerald-400" />
                        Copy this into your coding agent
                      </span>
                      <CopyButton text={AGENT_SETUP_PROMPT} compact />
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-[11px] leading-relaxed text-zinc-300">
                      {AGENT_SETUP_PROMPT}
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-zinc-400">Or run in your terminal:</span>
                        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-[10px] font-semibold">
                          {(["powershell", "macos", "linux"] as OsTab[]).map((os) => (
                            <button
                              key={os}
                              type="button"
                              onClick={() => setOsTab(os)}
                              className={`cursor-pointer rounded px-2 py-0.5 capitalize transition ${
                                osTab === os ? "bg-emerald-500 text-zinc-950" : "text-zinc-400 hover:text-white"
                              }`}
                            >
                              {os === "powershell" ? "PowerShell" : os === "macos" ? "macOS" : "Linux"}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
                        <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
                          {OS_SNIPPETS[osTab]}
                        </pre>
                        <CopyButton text={OS_SNIPPETS[osTab]} compact />
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 text-[11px] text-zinc-500">
                    <span className="text-zinc-300">CLI live on npm</span> (
                    <code className="font-mono text-zinc-300">clearcut-cli@3.0.1</code>) — run with{" "}
                    <code className="font-mono text-emerald-400">npx clearcut-cli@latest</code> or install globally.{" "}
                    <Link href="/get-started" className="text-emerald-400 underline underline-offset-4 hover:text-emerald-300">
                      Read /get-started →
                    </Link>
                  </p>
                </div>
              </div>
            </section>

            {/* 3. 3-Step Walkthrough */}
            <section id="how-it-works" className="scroll-mt-24 border-t border-zinc-800/70 py-16">
              <div className="mb-8">
                <p className="font-mono text-xs font-medium tracking-wider text-emerald-400 uppercase">
                  From prompt to local file
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-white sm:text-4xl">
                  No uploads. Even from an agent.
                </h2>
              </div>

              <div className="grid gap-px overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-800/70 md:grid-cols-3">
                {[
                  {
                    num: "01",
                    title: "Ask or drop",
                    body: "Drop files in the browser or paste them to your coding agent in plain English — no memorizing flags.",
                  },
                  {
                    num: "02",
                    title: "Runs locally",
                    body: "Browser tools run in Web Workers & WASM; CLI runs on local disk via @clearcut/core with atomic temp-file writes.",
                  },
                  {
                    num: "03",
                    title: "Done & verifiable",
                    body: "Collision-safe suffixes (_merged, _compressed, _summary.md), strict --json metadata, and honest exit codes 0–5.",
                  },
                ].map((step) => (
                  <div key={step.num} className="bg-zinc-950 p-6">
                    <span className="font-mono text-xs font-semibold text-emerald-400">
                      {step.num}
                    </span>
                    <h3 className="mt-3 text-base font-semibold text-white">{step.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">{step.body}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* 5. 3-Column Workflow Cards */}
            <section id="workflows" className="scroll-mt-24 border-t border-zinc-800/70 py-16">
              <div className="mb-8">
                <p className="font-mono text-xs font-medium tracking-wider text-emerald-400 uppercase">
                  Real workflows
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-white sm:text-4xl">
                  Built for the tasks you actually repeat.
                </h2>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {[
                  {
                    eyebrow: "PDF · SECURITY",
                    title: "Merge, compress & lock client packets",
                    body: "Combine Q1/Q2 PDFs, run lossless qpdf cleanup, and encrypt with AES-256 via --password-env.",
                    href: "/get-started#workflow-invoices",
                    cta: "See workflow recipe →",
                  },
                  {
                    eyebrow: "IMAGE · OPTIMIZE",
                    title: "Shrink bulk SVGs directly in your repo",
                    body: "Run SVGO multipass with viewBox preserved and --dry-run safety before overwriting assets.",
                    href: "/get-started#workflow-svg",
                    cta: "See SVG workflow →",
                  },
                  {
                    eyebrow: "PDF · INTELLIGENCE",
                    title: "Turn reports into Markdown summaries",
                    body: "Extract structured headings and generate offline extractive summaries with zero API keys.",
                    href: "/get-started#workflow-ocr",
                    cta: "See summary workflow →",
                  },
                ].map((card) => (
                  <Link
                    key={card.title}
                    href={card.href}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 transition hover:border-emerald-500/50 hover:bg-zinc-900/80"
                  >
                    <div>
                      <p className="font-mono text-[10px] font-semibold tracking-wider text-emerald-400 uppercase">
                        {card.eyebrow}
                      </p>
                      <h3 className="mt-2 text-base font-semibold text-white group-hover:text-emerald-300">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-400">{card.body}</p>
                    </div>
                    <span className="mt-5 inline-block text-xs font-medium text-zinc-300 underline decoration-zinc-700 underline-offset-4 group-hover:text-emerald-300">
                      {card.cta}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* 5. Minimalistic Tools Overview (titles only — full interactive grids live on /image and /pdf) */}
            <section id="tools" className="scroll-mt-24 border-t border-zinc-800/70 py-16">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-medium tracking-wider text-emerald-400 uppercase">
                    Suite overview
                  </p>
                  <h2 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-white sm:text-4xl">
                    46 tools across two clean hubs.
                  </h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Developers: inspect the full manifest via <code className="font-mono text-zinc-300">clearcut list --json</code> or the Agent Skill.
                </p>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {[
                  {
                    suite: "image" as const,
                    title: "Image Suite",
                    count: stats.image,
                    href: "/image",
                    cta: "Open Image Suite",
                  },
                  {
                    suite: "pdf" as const,
                    title: "PDF Suite",
                    count: stats.pdf,
                    href: "/pdf",
                    cta: "Open PDF Suite",
                  },
                ].map((group) => {
                  const items = TOOL_MANIFEST.filter((t) => t.suite === group.suite);
                  return (
                    <div
                      key={group.suite}
                      className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="text-base font-semibold text-white">
                            {group.title}{" "}
                            <span className="font-mono text-xs font-normal text-zinc-400">
                              ({group.count})
                            </span>
                          </h3>
                          <Link
                            href={group.href}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
                          >
                            {group.cta}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {items.map((tool) => (
                            <Link
                              key={tool.id}
                              href={tool.webRoute}
                              className="rounded-lg border border-zinc-800 bg-zinc-950/90 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
                            >
                              {tool.name}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 7. Privacy, Trust & Choose Your Path */}
            <section id="privacy" className="scroll-mt-24 border-t border-zinc-800/70 py-16">
              <div className="cc-editorial-band rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-6 sm:p-8">
                <div className="grid gap-6 md:grid-cols-3">
                  <div className="space-y-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Local by architecture</h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Tab memory blob URLs in the browser, local filesystem in the CLI, and
                      strict --offline mode to block first-run downloads and BYO LLM endpoints.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <FolderLock className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Auditable AGPL-3.0</h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Open source with zero telemetry. Pure Markdown Agent Skill with no opaque
                      scripts, backed by SECURITY.md and THIRD_PARTY_NOTICES.md.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <FileCode2 className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">Honest limits</h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      PDF/A is metadata prep only, Office→PDF uses local text rendering, visual
                      signatures are not X.509, and Camera RAW stays deferred.{" "}
                      <Link href="/get-started#limits" className="text-emerald-400 underline underline-offset-4">
                        See all limits →
                      </Link>
                    </p>
                  </div>
                </div>

                <div className="mt-8 grid gap-3 border-t border-zinc-800/70 pt-8 md:grid-cols-3">
                  <Link
                    href="/image"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-emerald-500/50"
                  >
                    <Layers className="h-4 w-4 text-emerald-400" />
                    <p className="mt-2 text-sm font-semibold text-white">Browser Suite</p>
                    <p className="mt-1 text-xs text-zinc-400">14 Image + 32 PDF tools, instant launch.</p>
                  </Link>
                  <Link
                    href="/get-started#cli"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-emerald-500/50"
                  >
                    <Terminal className="h-4 w-4 text-emerald-400" />
                    <p className="mt-2 text-sm font-semibold text-white">Terminal CLI</p>
                    <p className="mt-1 text-xs text-zinc-400">24 Tier 1 PDF commands + SVG compress.</p>
                  </Link>
                  <Link
                    href="/get-started#choose-agent"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-emerald-500/50"
                  >
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <p className="mt-2 text-sm font-semibold text-white">Agent Skill</p>
                    <p className="mt-1 text-xs text-zinc-400">Works with Claude Code, Codex, Antigravity &amp; OpenCode.</p>
                  </Link>
                </div>
              </div>
            </section>
          </main>

          {/* Sticky Right-Side "On this page" Rail (rea.tools style) */}
          <aside
            aria-label="On this page"
            className="hidden w-44 shrink-0 pt-20 xl:block"
          >
            <div className="sticky top-24 space-y-2 border-l border-zinc-800/80 pl-4">
              <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                On this page
              </p>
              <nav className="flex flex-col gap-1.5 text-xs">
                {RAIL_SECTIONS.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className={`transition ${
                      activeId === s.id
                        ? "font-medium text-emerald-400"
                        : "text-zinc-500 hover:text-zinc-200"
                    }`}
                  >
                    {s.label}
                  </a>
                ))}
              </nav>
            </div>
          </aside>
        </div>
      </div>

      <LandingFooter />
    </div>
  );
}
