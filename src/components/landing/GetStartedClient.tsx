"use client";

import Link from "next/link";
import { ArrowUp, ChevronRight } from "lucide-react";
import { CopyButton } from "@/components/landing/CopyButton";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";

interface DocSection {
  id: string;
  number: string;
  title: string;
  summary: string;
  markdown: string;
  content: React.ReactNode;
}

const SECTIONS: DocSection[] = [
  {
    id: "choose-path",
    number: "1",
    title: "Choose your path",
    summary: "Pick the browser web app for instant clicks, or install the CLI & Agent Skill for terminal and coding-agent workflows.",
    markdown: `## 1. Choose your path\n\n- Browser App (no install): https://clearcut-khaki.vercel.app/image (14 tools) and https://clearcut-khaki.vercel.app/pdf (32 tools)\n- Agent Skill: \`npx skills add IamGeniusORG/ClearCut -g\`\n- CLI source: \`packages/cli\` (36 CLI-ready PDF & Image commands + \`image compress-svg\`)`,
    content: (
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/image" className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-emerald-500/50">
          <p className="text-xs font-semibold text-white">No-install Web App</p>
          <p className="mt-1 text-xs text-zinc-400">Open /image (14) or /pdf (32) and start dropping files immediately.</p>
        </Link>
        <a href="#install" className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 transition hover:border-emerald-500/50">
          <p className="text-xs font-semibold text-white">CLI &amp; Agent Skill</p>
          <p className="mt-1 text-xs text-zinc-400">Let Claude Code, Codex, Antigravity, or OpenCode run local tools for you.</p>
        </a>
      </div>
    ),
  },
  {
    id: "prepare",
    number: "2",
    title: "Prepare your computer",
    summary: "The ClearCut web app works in any modern browser. For local CLI and Agent Skill installs, check your Node.js version.",
    markdown: `## 2. Prepare your computer\n\n- ClearCut CLI requires **Node.js >= 20.9.0**.\n- \`npx skills add\` requires **Node.js >= 22.20**.\n- Check your version: \`node -v\``,
    content: (
      <div className="space-y-3 text-xs leading-relaxed text-zinc-300">
        <p>
          Check your version by running <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-emerald-300">node -v</code>:
          ClearCut CLI requires <strong>Node.js 20.9.0+</strong>; installing skills via <code className="font-mono text-zinc-200">npx skills</code> requires <strong>Node.js 22.20+</strong>.
        </p>
        <div className="space-y-2 pt-1">
          <details className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5">
            <summary className="cursor-pointer font-medium text-emerald-400">I don&apos;t code — can I just use the website?</summary>
            <p className="mt-2 text-zinc-400">
              Yes. Skip the rest of this page and open <Link href="/image" className="text-white underline">/image</Link> or{" "}
              <Link href="/pdf" className="text-white underline">/pdf</Link> — zero installs required.
            </p>
          </details>
          <details className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5">
            <summary className="cursor-pointer font-medium text-emerald-400">How do I open a terminal on Windows / macOS / Linux?</summary>
            <p className="mt-2 text-zinc-400">
              Windows: press <kbd className="rounded border border-zinc-700 px-1">Win</kbd>, type <strong>PowerShell</strong>, press Enter.
              macOS: press <kbd className="rounded border border-zinc-700 px-1">Cmd+Space</kbd>, type <strong>Terminal</strong>.
              Linux: open your desktop terminal or press <kbd className="rounded border border-zinc-700 px-1">Ctrl+Alt+T</kbd>.
            </p>
          </details>
          <details className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5">
            <summary className="cursor-pointer font-medium text-emerald-400">Windows PowerShell &amp; paths with spaces</summary>
            <p className="mt-2 text-zinc-400">
              Always wrap file paths containing spaces in double quotes (e.g. <code className="font-mono text-zinc-200">&quot;C:\\My Docs\\report.pdf&quot;</code>).
              PowerShell 5.1 does not support <code className="font-mono text-zinc-200">&amp;&amp;</code>; run commands on separate lines.
            </p>
          </details>
        </div>
      </div>
    ),
  },
  {
    id: "choose-agent",
    number: "3",
    title: "Choose a coding agent",
    summary: "One Agent Skill folder (skills/clearcut/) follows the open agentskills.io standard and works across major coding agents.",
    markdown: `## 3. Choose a coding agent\n\n| Agent | Global Path | Flag |\n| --- | --- | --- |\n| Google Antigravity | ~/.gemini/config/skills/clearcut/ | -a antigravity |\n| OpenAI Codex | ~/.agents/skills/clearcut/ | -a codex |\n| Claude Code | ~/.claude/skills/clearcut/ | -a claude-code |\n| OpenCode | ~/.config/opencode/skills/clearcut/ | -a opencode |`,
    content: (
      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 text-[11px] text-zinc-400 uppercase">
            <tr>
              <th className="px-4 py-2.5">Agent</th>
              <th className="px-4 py-2.5">Global skill path</th>
              <th className="px-4 py-2.5">Flag</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70 font-mono text-[11px] text-zinc-300">
            <tr><td className="px-4 py-2.5 font-sans font-medium text-white">Google Antigravity</td><td className="px-4 py-2.5">~/.gemini/config/skills/clearcut/</td><td className="px-4 py-2.5 text-emerald-300">-a antigravity</td></tr>
            <tr><td className="px-4 py-2.5 font-sans font-medium text-white">OpenAI Codex</td><td className="px-4 py-2.5">~/.agents/skills/clearcut/</td><td className="px-4 py-2.5 text-emerald-300">-a codex</td></tr>
            <tr><td className="px-4 py-2.5 font-sans font-medium text-white">Claude Code</td><td className="px-4 py-2.5">~/.claude/skills/clearcut/</td><td className="px-4 py-2.5 text-emerald-300">-a claude-code</td></tr>
            <tr><td className="px-4 py-2.5 font-sans font-medium text-white">OpenCode</td><td className="px-4 py-2.5">~/.config/opencode/skills/clearcut/</td><td className="px-4 py-2.5 text-emerald-300">-a opencode</td></tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: "install",
    number: "4",
    title: "Install ClearCut",
    summary: "Auto-detect installed agents globally with one command, or target specific agents explicitly.",
    markdown: `## 4. Install ClearCut\n\n\`\`\`bash\nnpx skills add IamGeniusORG/ClearCut -g\n# Or target specific agents:\nnpx skills add IamGeniusORG/ClearCut -a claude-code -a codex -a antigravity -a opencode\n\`\`\``,
    content: (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
          <code className="overflow-x-auto font-mono text-xs text-emerald-300">
            npx skills add IamGeniusORG/ClearCut -g
          </code>
          <CopyButton text="npx skills add IamGeniusORG/ClearCut -g" compact />
        </div>
        <p className="text-[11px] text-zinc-400">
          Prefer a quiet global CLI install? Run <code className="font-mono text-emerald-300">npm i -g clearcut-cli</code> and inspect commands with <code className="font-mono text-zinc-200">clearcut list</code> (add <code className="font-mono text-zinc-200">--ready</code> or <code className="font-mono text-zinc-200">--json</code> as needed). For skills without prompts, append <code className="font-mono text-zinc-200">--yes</code>.
        </p>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
          <code className="overflow-x-auto font-mono text-[11px] text-zinc-300">
            npx skills add IamGeniusORG/ClearCut -a claude-code -a codex -a antigravity -a opencode
          </code>
          <CopyButton text="npx skills add IamGeniusORG/ClearCut -a claude-code -a codex -a antigravity -a opencode" compact />
        </div>
        <details className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs">
          <summary className="cursor-pointer font-medium text-emerald-400">How to update or remove the ClearCut skill</summary>
          <p className="mt-2 text-zinc-400">
            Re-run <code className="font-mono text-zinc-200">npx skills add IamGeniusORG/ClearCut -g</code> to refresh, or remove the <code className="font-mono text-zinc-200">clearcut/</code> directory from your agent&apos;s global skills path.
          </p>
        </details>
      </div>
    ),
  },
  {
    id: "workflows",
    number: "5",
    title: "Try your first workflows",
    summary: "Real, copyable commands showing PDF packet chaining, bulk SVG optimization, and offline PDF summaries.",
    markdown: `## 5. Try your first workflows\n\n\`\`\`bash\nclearcut pdf workflow q1.pdf q2.pdf --steps "page-numbers,compress,protect" --password-env PDF_PW -o packet.pdf --json\nclearcut image compress-svg assets/*.svg --out-dir ./dist/icons --json\nclearcut pdf summarize annual-report.pdf --max-sentences 5 --offline --json\n\`\`\``,
    content: (
      <div className="space-y-4 text-xs">
        <div id="workflow-invoices" className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <p className="font-semibold text-white">Merge, number, compress &amp; lock a client packet</p>
          <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-emerald-300">
            clearcut pdf workflow q1.pdf q2.pdf --steps &quot;page-numbers,compress,protect&quot; --password-env PDF_PW -o packet.pdf --json
          </pre>
        </div>
        <div id="workflow-svg" className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <p className="font-semibold text-white">Shrink bulk SVGs without overwriting originals</p>
          <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-emerald-300">
            clearcut image compress-svg assets/*.svg --out-dir ./dist/icons --json
          </pre>
        </div>
        <div id="workflow-ocr" className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
          <p className="font-semibold text-white">Extract an offline PDF summary or run local image OCR</p>
          <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-emerald-300">
            {`clearcut pdf summarize annual-report.pdf --max-sentences 5 --offline --json\nclearcut pdf ocr receipt.png --lang eng -o receipt_ocr.txt --json`}
          </pre>
        </div>
      </div>
    ),
  },
  {
    id: "cli",
    number: "6",
    title: "CLI options & safety flags",
    summary: "Built to fail safely with atomic temp-file writes, collision-safe suffixes, zero interactive prompts, and deterministic exit codes.",
    markdown: `## 6. CLI options & safety flags\n\n- \`--dry-run\`: preview outputs without writing\n- \`--json\`: strict stdout JSON (warnings on stderr)\n- \`--offline\`: block OCR downloads & BYO API calls\n- \`--password-env VAR\` / \`--password-stdin\`: avoid leaking passwords in shell history\n- Exit codes: 0 ok, 1 runtime, 2 usage, 3 password, 4 missing pack/offline, 5 output exists`,
    content: (
      <div className="space-y-3 text-xs text-zinc-300">
        <ul className="space-y-1.5">
          <li><code className="font-mono text-emerald-300">--dry-run</code> — plan destination paths without touching disk.</li>
          <li><code className="font-mono text-emerald-300">--json</code> — strict single JSON object on stdout; warnings go to stderr.</li>
          <li><code className="font-mono text-emerald-300">--offline</code> — blocks first-run OCR traineddata fetches &amp; opt-in BYO API calls.</li>
          <li><code className="font-mono text-emerald-300">--password-env VAR</code> / <code className="font-mono text-emerald-300">--password-stdin</code> — keep passwords out of shell history.</li>
        </ul>
        <p className="font-mono text-[11px] text-zinc-400">
          Exit codes: 0 ok · 1 runtime error · 2 usage error · 3 password error · 4 missing pack/offline · 5 output exists
        </p>
      </div>
    ),
  },
  {
    id: "limits",
    number: "7",
    title: "Limits & honest caveats",
    summary: "Clear boundaries between what runs locally today vs. planned v3.1+ raster/AI packs or external engines.",
    markdown: `## 7. Limits & honest caveats\n\n- PDF/A is metadata prep + qpdf linearize (strict ISO 19005 needs Ghostscript/veraPDF).\n- Office <-> PDF uses local text/outline/table rendering.\n- CLI v3.0 OCR accepts image files directly (scanned PDF rasterization lands in v3.1).\n- Sign PDF is visual placement only (not X.509). Unlock requires the valid password.\n- Camera RAW (DNG/CR2/NEF/ARW) remains deferred.`,
    content: (
      <ul className="space-y-2 text-xs leading-relaxed text-zinc-400">
        <li><strong className="text-zinc-200">PDF to PDF/A:</strong> metadata prep &amp; qpdf linearization only (strict ISO 19005 needs Ghostscript/veraPDF).</li>
        <li><strong className="text-zinc-200">Office ↔ PDF:</strong> local text, outline, and table rendering (complex layouts need LibreOffice).</li>
        <li><strong className="text-zinc-200">OCR in CLI v3.1:</strong> accepts both image inputs and scanned PDFs (via optional <code className="font-mono">@napi-rs/canvas</code>, <code className="font-mono">--max-pages</code> default 25).</li>
        <li><strong className="text-zinc-200">Sign &amp; Unlock:</strong> signatures are visual placement only (not X.509); unlock requires the valid password.</li>
        <li><strong className="text-zinc-200">HTML to IMAGE / PDF:</strong> sanitized local snippets only (no arbitrary URL fetch due to CORS).</li>
        <li><strong className="text-zinc-200">Camera RAW:</strong> deferred due to input size, mobile RAM, and licensing.</li>
      </ul>
    ),
  },
  {
    id: "help",
    number: "8",
    title: "Getting help",
    summary: "Questions, bug reports, and new tool proposals live on GitHub.",
    markdown: `## 8. Getting help\n\n- Discussions: https://github.com/IamGeniusORG/ClearCut/discussions\n- Issues: https://github.com/IamGeniusORG/ClearCut/issues\n- Security reports: https://github.com/IamGeniusORG/ClearCut/blob/main/SECURITY.md`,
    content: (
      <div className="flex flex-wrap gap-3 text-xs">
        <a href="https://github.com/IamGeniusORG/ClearCut/discussions" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-zinc-200 hover:border-emerald-500/50">
          GitHub Discussions →
        </a>
        <a href="https://github.com/IamGeniusORG/ClearCut/issues" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-zinc-200 hover:border-emerald-500/50">
          Report an issue →
        </a>
        <a href="https://github.com/IamGeniusORG/ClearCut/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-zinc-200 hover:border-emerald-500/50">
          Security Policy →
        </a>
      </div>
    ),
  },
];

export function GetStartedClient() {
  return (
    <div id="top" className="min-h-screen bg-zinc-950 text-zinc-100">
      <LandingHeader />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:flex lg:gap-12 lg:px-8">
        {/* Left Sticky Numbered Sidebar (rea.tools/get-started style) */}
        <aside aria-label="Guide sections" className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-24 space-y-3">
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              On this page
            </p>
            <nav className="flex flex-col gap-1.5 text-xs">
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="flex items-center gap-2 rounded-lg px-2 py-1 text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
                >
                  <span className="font-mono text-[11px] text-emerald-400">{s.number}.</span>
                  <span>{s.title}</span>
                </a>
              ))}
            </nav>
          </div>
        </aside>

        {/* Center Documentation Column */}
        <main className="min-w-0 flex-1 max-w-3xl space-y-8">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Link href="/" className="transition hover:text-zinc-300">
                Home
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-zinc-300">Get started</span>
            </div>
            <h1 className="font-editorial mt-3 text-4xl font-medium tracking-tight text-white sm:text-5xl">
              Set up ClearCut.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Use all 46 tools directly in your browser or connect the open Agent Skill
              so your coding agent can process local PDFs and SVGs offline.
            </p>
          </div>

          <div className="space-y-6">
            {SECTIONS.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      {section.number}. {section.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {section.summary}
                    </p>
                  </div>
                  <CopyButton
                    text={section.markdown}
                    label="Copy section as Markdown"
                    copiedLabel="Copied Markdown"
                    compact
                  />
                </div>
                <div className="mt-4">{section.content}</div>
              </section>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
            >
              <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
              Top
            </a>
          </div>
        </main>
      </div>

      <LandingFooter />
    </div>
  );
}
