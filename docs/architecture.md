# ClearCut Architecture

ClearCut is a static-first, local-first **46-tool Image & PDF suite** (`14 Image` + `32 PDF`) built on **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript (strict)**, and **Tailwind CSS v4**, designed for zero-sleep deployment on **Vercel**.

## Core Architectural Principles

1. **Route-per-Tool Lazy Loading**:
   - **Image Suite (`/image`, 14 tools):** `/remove-background`, `/compress`, `/resize`, `/rotate`, `/watermark`, `/convert-to-jpg`, `/convert-from-jpg`, `/crop`, `/meme`, `/editor`, `/html-to-image`, `/upscale`, `/blur-face`, `/remove-watermark`.
   - **PDF Suite (`/pdf`, 32 tools):** `/pdf/merge`, `/pdf/split`, `/pdf/organize`, `/pdf/rotate`, `/pdf/page-numbers`, `/pdf/watermark`, `/pdf/jpg-to-pdf`, `/pdf/pdf-to-jpg`, `/pdf/crop`, `/pdf/compress`, `/pdf/repair`, `/pdf/sign`, `/pdf/edit`, `/pdf/redact`, `/pdf/forms`, `/pdf/compare`, `/pdf/scan`, `/pdf/pdf-to-markdown`, `/pdf/workflows`, `/pdf/protect`, `/pdf/unlock`, `/pdf/ocr`, `/pdf/pdf-to-pdfa`, `/pdf/html-to-pdf`, `/pdf/pdf-to-word`, `/pdf/pdf-to-powerpoint`, `/pdf/pdf-to-excel`, `/pdf/word-to-pdf`, `/pdf/powerpoint-to-pdf`, `/pdf/excel-to-pdf`, `/pdf/summarizer`, `/pdf/translate`.
   - Root `/` currently redirects (`307`) to `/image`; reserved for a future showcase landing page.
2. **In-Memory Cross-Route Session (`SessionProvider`)**: Wraps `src/app/layout.tsx` to preserve **Session History** and **"Send To..."** chained files across route transitions in tab RAM only.
3. **Theme Architecture (`ThemeToggle` + Tailwind v4 CSS Variables)**:
   - Inline `<head>` script in `src/app/layout.tsx` sets `document.documentElement.dataset.theme` from `localStorage["clearcut-theme"]` before first paint (zero flash).
   - `ThemeToggle.tsx` appears only on hub routes (`/`, `/image`, `/pdf`) inside `SiteHeader.tsx` and uses `document.startViewTransition()` with a circular `clip-path` reveal expanding from the button center.
   - `src/app/globals.css` overrides `--color-zinc-*` and deepened accent variables under `html[data-theme="light"]`, keeping `<canvas>`, `<iframe>`, and `<img>` `bg-white` stages untouched.
4. **Web Workers & Self-Hosted WASM**:
   - `scripts/copy-pdf-worker.mjs` runs on `postinstall`, `predev`, and `prebuild` to sync `public/pdf.worker.min.mjs` (`pdfjs-dist@5.4.624`) and `public/qpdf.wasm` (`@mssio/qpdf-wasm@1.1.0`), both gitignored.
   - `PdfCompareWorkspace.tsx` intentionally keeps at most one `PDFDocumentProxy` open at a time to avoid `pdfjs-dist@5.4.624`'s static `PagesMapper.#pagesNumber` collision across documents with differing page counts.
   - Image Suite workers: `bg-remover.worker.ts`, `image-ops.worker.ts`, `convert.worker.ts`, `upscale.worker.ts`, `face-detect.worker.ts`, `inpaint.worker.ts`. PDF worker: `pdf.worker.ts`.
5. **Cross-Origin Isolation**: `next.config.ts` applies `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` on `/(.*)` so `SharedArrayBuffer`, ONNX WASM, `pdf.worker.min.mjs`, and `qpdf.wasm` all load cleanly same-origin.

## Security Guardrails

- **True PDF Redaction (`src/lib/pdf-ops/redact.ts`):** Permanently rasterizes affected pages, paints opaque blackout regions into pixel buffers, replaces those pages with flat images, and strips document metadata.
- **Authorized PDF Unlock (`src/lib/pdf-ops/protect-unlock.ts`):** Uses unmodified `qpdf 12.4.2` WASM with user-supplied passwords only — never cracks passwords.
- **HTML Sanitization (`html-sanitize.ts`, `html-to-pdf.ts`):** Strips `<script>`, `<style>`, `<iframe>`, `<object>`, `<embed>`, event handlers, `srcset`, non-`data:image/` `src`, and `javascript:`/`vbscript:`/`data:` `href` attributes inside sandboxed `sandbox=""` previews.
- **Opt-In LLM Endpoints (`text-intelligence.ts`):** Zero silent outbound calls; requires explicit user endpoint & key, allowing HTTPS (or HTTP only for `localhost`/`127.0.0.1`).
