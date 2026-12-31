# ClearCut PDF Suite Roadmap (31 Tools + Workflows)

This document prepares ClearCut to expand cleanly from its shipped **14-tool Image Suite** (`src/lib/tools-registry.ts`) to a companion **PDF Suite** under `/pdf/*`, covering all **31 tools + Workflows** shown in the iLovePDF reference screenshots while preserving ClearCut's **local-first, zero-upload, clean-room AGPL-3.0** architecture.

> **Clean-room & legal note:** All implementations must be original code built on permissively licensed open-source libraries. Do **not** copy iLovePDF UI assets, copy, trademarks, or proprietary code, and do **not** render dead/disabled placeholder cards on `/`.

---

## Architecture Integration Plan

```text
src/
├── app/pdf/
│   ├── page.tsx                  # PDF Hub (links only to shipped PDF tools)
│   └── <slug>/
│       ├── page.tsx              # Route metadata + workspace
│       └── opengraph-image.tsx   # Dedicated card via createClearCutOgImage
├── components/pdf/
│   ├── PdfShell.tsx              # Shared PDF upload, password prompt, progress & download shell
│   └── PdfPageGrid.tsx           # Virtualized/lazy thumbnail grid (drag reorder, rotate, delete, select)
├── lib/
│   ├── pdf-tools-registry.ts     # Single source of truth (scaffolded — PLANNED_PDF_TOOLS)
│   ├── pdf-ops/
│   │   ├── types.ts              # Shared types & PdfServerAdapter interface (scaffolded)
│   │   ├── index.ts              # Barrel exports (scaffolded)
│   │   └── <tool>.ts             # Pure PDF logic (testable in Node + Workers)
│   └── zip-export.ts             # Reuse for Split PDF / PDF→JPG / batch exports
└── workers/
    └── pdf.worker.ts             # Dedicated Web Worker for heavy rendering/encoding
```

---

## Feasibility & Phase Breakdown (All 31 Tools + Workflows)

### PDF Phase 1 — Core Local JS (8 Tools, **SHIPPED** on `feat/pdf-suite-scaffold`)
*Installed & verified packages:*
- `pdf-lib@1.17.1` (**MIT**) — create, merge, split, rotate, watermark, page numbers, embed JPG/PNG in `src/workers/pdf.worker.ts`
- `pdfjs-dist@5.4.624` (**Apache-2.0**) — render page thumbnails & PDF→JPG using self-hosted same-origin `/pdf.worker.min.mjs` (synced via `scripts/copy-pdf-worker.mjs`, Node `>=20.16.0` compatible, `Promise.withResolvers` fallback guard for Safari 17.0–17.3)

| Tool | Route | Engine | Notes |
| --- | --- | --- | --- |
| Merge PDF | `/pdf/merge` | `pdf-lib` | Drag + arrow reorder (mobile accessible) |
| Split PDF | `/pdf/split` | `pdf-lib` + `jszip` | Page ranges, fixed chunks, extract all |
| Organize PDF | `/pdf/organize` | `pdf-lib` + `pdfjs-dist` | Reorder, rotate, duplicate, delete pages |
| Rotate PDF | `/pdf/rotate` | `pdf-lib` | All / odd / even / selected page rotation |
| Page numbers | `/pdf/page-numbers` | `pdf-lib` | Position anchors, format templates, margins |
| Watermark PDF | `/pdf/watermark` | `pdf-lib` | Text/image overlay, opacity, angle, page scope |
| JPG to PDF | `/pdf/jpg-to-pdf` | `pdf-lib` | Fit/page size (A4/Letter/Auto), margins, orientation |
| PDF to JPG | `/pdf/pdf-to-jpg` | `pdfjs-dist` + `jszip` | Render DPI selector + ZIP export |

### PDF Phase 2 — Editing, Security & Utilities (11 Tools, **SHIPPED** on `feat/pdf-suite-scaffold`)
*Shipped using `pdf-lib`, `pdfjs-dist`, `@mssio/qpdf-wasm`, Canvas, and `getUserMedia`:*

| Tool | Route | Engine | Honest Caveat |
| --- | --- | --- | --- |
| Crop PDF | `/pdf/crop` | `pdf-lib` + `pdfjs-dist` | Visual CropBox/MediaBox editor |
| Compress PDF | `/pdf/compress` | `pdf-lib` + `pdfjs-dist` | Rasterized mode flattens selectable text — warn clearly |
| Repair PDF | `/pdf/repair` | `pdf-lib` | Best-effort re-save; severely broken files may fail |
| Sign PDF | `/pdf/sign` | `pdf-lib` | Visual signature placement (not X.509 certificate signing) |
| Edit PDF | `/pdf/edit` | `pdf-lib` + Canvas | Text, images, shapes, freehand annotations |
| Redact PDF | `/pdf/redact` | `pdf-lib` + `pdfjs-dist` | **Must rasterize redacted pages** so hidden text is truly gone |
| PDF Forms | `/pdf/forms` | `pdf-lib` | Fill/create AcroForm text, checkbox, dropdown fields |
| Compare PDF | `/pdf/compare` | `pdfjs-dist` | Side-by-side visual diff + extracted text diff |
| Scan to PDF | `/pdf/scan` | `getUserMedia` + Canvas + `pdf-lib` | Contrast/B&W filter, manual crop, multi-page export |
| PDF to Markdown | `/pdf/pdf-to-markdown` | `pdfjs-dist` | Local text/heading/link extraction |
| Create a workflow | `/pdf/workflows` | `pdf-ops` pipeline | Local multi-step chaining (e.g. Merge → Watermark → Compress) |

### PDF Phase 3 — Lazy WASM Security, Archival & OCR (4 Tools, **SHIPPED** on `feat/pdf-suite-scaffold`)
*Installed & verified: `@mssio/qpdf-wasm@1.1.0` (Apache-2.0, self-hosted `/qpdf.wasm`) and `tesseract.js@7.0.0` (Apache-2.0, lazy traineddata cached in IndexedDB):*

| Tool | Route | Tier | Caveat |
| --- | --- | --- | --- |
| Protect PDF | `/pdf/protect` | `lazy-wasm` | `pdf-lib` lacks native AES encryption; evaluate WASM `qpdf`/equivalent |
| Unlock PDF | `/pdf/unlock` | `lazy-wasm` | Requires valid password — never crack passwords |
| OCR PDF | `/pdf/ocr` | `lazy-ai-ocr` | Lazy `tesseract.js` (**Apache-2.0**) + cached language traineddata |
| PDF to PDF/A | `/pdf/pdf-to-pdfa` | `hybrid-server` | Strict ISO 19005 compliance needs Ghostscript / veraPDF |

### PDF Phase 4 — Office Conversions, HTML→PDF & Intelligence (9 Tools, **SHIPPED** on `feat/pdf-suite-scaffold`)
*Shipped with `docx@9.23.0` (MIT), `pptxgenjs@4.0.1` (MIT), `mammoth@1.13.1` (BSD-2-Clause), `write-excel-file@4.1.24` (MIT), `read-excel-file@9.3.35` (MIT), local extractive summarizer, and opt-in BYO-key LLM endpoints (high-fidelity LibreOffice/Playwright server workers remain reserved behind `PdfServerAdapter`):*

| Tool | Route | Local Option | Full-Fidelity Option |
| --- | --- | --- | --- |
| HTML to PDF | `/pdf/html-to-pdf` | Sanitized local HTML snippet → print/canvas PDF | Server Playwright worker (URLs blocked by CORS locally) |
| PDF to Word | `/pdf/pdf-to-word` | Basic text DOCX (`docx`, MIT) | Dedicated LibreOffice / conversion worker |
| PDF to PowerPoint | `/pdf/pdf-to-powerpoint` | Page-image slides (`pptxgenjs`, MIT) | Dedicated conversion worker |
| PDF to Excel | `/pdf/pdf-to-excel` | Basic coordinate-grouped table CSV/XLSX | Dedicated extraction worker |
| Word to PDF | `/pdf/word-to-pdf` | Basic text/preview | LibreOffice server worker |
| PowerPoint to PDF | `/pdf/powerpoint-to-pdf` | None (deferred without server) | LibreOffice server worker |
| Excel to PDF | `/pdf/excel-to-pdf` | Paginated table canvas/PDF | LibreOffice server worker |
| AI Summarizer | `/pdf/summarizer` | Heavy lazy WebLLM / Transformers.js | Optional user-supplied API key |
| Translate PDF | `/pdf/translate` | Heavy lazy translation model | Optional user-supplied API key |

---

## Technical Guardrails (All PDF Phases)

1. **Preserve Image Suite & headers:** Never regress the 14 image tools, `COOP: same-origin` / `COEP: credentialless`, `SessionProvider` `blob:` ownership, or lazy worker chunk isolation (`/` must stay light).
2. **Pre-install license & size gate:** Before adding any PDF/WASM/AI package, inspect exact version, license, gzipped/WASM size, and Next.js 16 Turbopack + single-threaded Safari compatibility.
3. **True security on Redact & Unlock:** Never fake PDF redaction with a reversible vector rectangle over selectable text. Never claim password cracking.
4. **Memory guardrails:** Lazily render PDF thumbnails (`IntersectionObserver` / capped DPI on mobile Safari), clean up `pdfjs` tasks/canvases on unmount, and avoid storing duplicate full PDF buffers in React state.
5. **Verification per phase:** `npx tsc --noEmit` (0 errors), `npm run lint` (0 errors/warnings), `npm run build` (static prerender + chunk isolation), Node smoke tests on `pdf-ops`, and live Chrome QA (desktop + `390×844` mobile).
