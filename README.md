<div align="center">

<a href="https://clearcut-khaki.vercel.app/">
  <img src="src/app/icon.svg" alt="ClearCut Logo" width="84" height="84" />
</a>

<h1>ClearCut</h1>

<p><strong>Drop. Edit. Done.</strong></p>

<p>
  Browser-based, local-first <strong>46-tool Image &amp; PDF suite</strong> (<strong>14 Image tools</strong> + <strong>32 PDF tools</strong>).<br />
  Powered by <strong>Next.js 16</strong>, <strong>Web Workers</strong>, <strong>WebGPU / WASM</strong>, <strong>pdf-lib</strong>, <strong>PDF.js</strong>, <strong>qpdf</strong>, and <strong>Tesseract.js</strong> — no uploads, no sign-ups.
</p>

<p>
  <a href="https://clearcut-khaki.vercel.app/">
    <img src="https://img.shields.io/badge/Launch_ClearCut-Live_App-10b981?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch ClearCut Live App" />
  </a>
  <a href="https://github.com/IamGeniusORG/ClearCut/discussions">
    <img src="https://img.shields.io/badge/Discussions-Community-27272a?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Discussions" />
  </a>
</p>

<p>
  <a href="https://github.com/IamGeniusORG/ClearCut/actions/workflows/ci.yml">
    <img src="https://github.com/IamGeniusORG/ClearCut/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-0d9488?style=flat-square" alt="License: AGPL-3.0" />
  </a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript Strict" />
  <a href="CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-Welcome-10b981?style=flat-square" alt="PRs Welcome" />
  </a>
</p>

<p>
  <a href="#image-suite-14-tools">Image Suite</a> ·
  <a href="#pdf-suite-32-tools">PDF Suite</a> ·
  <a href="#why-clearcut">Why ClearCut</a> ·
  <a href="#architecture-overview">Architecture</a> ·
  <a href="#browser-limits--honest-caveats">Browser Limits</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#license--third-party-notices">License</a>
</p>

</div>

---

## Why ClearCut?

- **Private by architecture:** Images, PDFs, Office docs, and exported blobs stay strictly in tab memory (`blob:` URLs). Zero server uploads, zero accounts, zero tracking cookies.
- **Two full suites, one header:** Editorial showcase landing page at `/`, setup guide at `/get-started`, **`/image` (14 tools)**, and **`/pdf` (32 tools)**.
- **CLI, MCP server & universal Agent Skill (`v3.1.0`):** Standalone `clearcut-cli` (36 local PDF & Image commands including optional `sharp`/`@napi-rs/canvas` raster engines + `image compress-svg`), sandboxed stdio `clearcut-mcp-server`, and `skills/clearcut/SKILL.md` (`npx skills add IamGeniusORG/ClearCut -g`) for Claude Code, Codex, Antigravity, and OpenCode.
- **Dark & Light mode with circular reveal:** Hub and editorial pages (`/`, `/get-started`, `/image`, `/pdf`) feature a Sun/Moon toggle with a smooth View Transition circular wipe and persistent `localStorage` preference carried automatically into every tool.
- **Zero-sleep Vercel architecture:** Static-first Next.js App Router build with lazy Web Workers and self-hosted WASM workers (`/pdf.worker.min.mjs`, `/qpdf.wasm`).

---

## Image Suite (14 Tools) — `/image`

All 14 tools share in-memory **Session History**, drag-and-drop and `Ctrl+V` / `Cmd+V` paste support, **`Send To...`** chaining, collision-safe ZIP exports, and dedicated Open Graph cards.

| Tool | Route | Category | Highlights | Suffix |
| :--- | :--- | :--- | :--- | :--- |
| **Compress IMAGE** | `/compress` | Optimize | JPG, WebP, PNG (`upng-js`), SVG (`svgo`), animated GIF, keep-original safeguard | `_compressed` |
| **Resize IMAGE** | `/resize` | Optimize | Pixels / %, aspect lock, do-not-enlarge, SVG `viewBox`, animated GIF | `_resized` |
| **Upscale Image** *(AI)* | `/upscale` | Optimize | 2× / 4× tiled `realesr-general-x4v3.onnx` (4.65 MB) + bicubic fallback | `_upscaled` |
| **Remove background** *(AI)* | `/remove-background` | Edit | On-device `@imgly/background-removal`, transparent/solid swap | `_no_bg` |
| **Crop IMAGE** | `/crop` | Edit | 8-handle visual cropper, 7 aspect presets, arrow nudge, GIF & batch crop | `_cropped` |
| **Rotate IMAGE** | `/rotate` | Edit | 90°/180°/Flip, landscape/portrait filters, animated GIF preservation | `_rotated` |
| **Photo editor** | `/editor` | Edit | 8 adjustments, 6 presets, 4 frames, text/vector overlays, 40-step Undo/Redo | `_edited` |
| **Meme generator** | `/meme` | Create | 8 local SVG templates + custom upload, draggable text layers | `_meme` |
| **Convert to JPG** | `/convert-to-jpg` | Convert | Matte picker, EXIF, native PNG/WebP/SVG/BMP/GIF + lazy HEIC/TIFF/PSD | `_to_jpg` |
| **Convert from JPG** | `/convert-from-jpg` | Convert | PNG/WebP/1f-GIF + **Animated GIF Builder** | `_from_jpg` / `_animated` |
| **HTML to IMAGE** | `/html-to-image` | Convert | Sanitized local HTML/CSS/SVG, `sandbox=""` preview, `1x`/`2x` export | `_html_img` |
| **Watermark IMAGE** | `/watermark` | Security | Text/logo, tiled grid, 9-grid anchors, live re-compositing | `_watermarked` |
| **Blur face** *(AI)* | `/blur-face` | Security | **YuNet** ONNX detector (227 KB) + manual boxes, Blur/Pixelate/Blackout | `_blurred` |
| **Remove watermark** *(AI)* | `/remove-watermark` | Edit | **MI-GAN** inpainting (26.8 MB) + Fast Inpaint / Heal / De-blend | `_clean` |

---

## PDF Suite (32 Tools) — `/pdf`

Compact tapered desktop hub (`6 + 6 + 6 + 6 + 5 + 3`) with dedicated Open Graph cards and zero dead links.

| Tool | Route | Category | Highlights | Suffix |
| :--- | :--- | :--- | :--- | :--- |
| **Merge PDF** | `/pdf/merge` | Organize | Combine multiple PDFs in custom drag-and-drop order | `_merged` |
| **Split PDF** | `/pdf/split` | Organize | Split by ranges, fixed intervals, or extract all into a ZIP | `_split` / `_part_N` / `_pN` / `.zip` |
| **Organize PDF** | `/pdf/organize` | Organize | Reorder, rotate, duplicate, or delete pages with live thumbnails | `_organized` |
| **Compress PDF** | `/pdf/compress` | Optimize | Lossless `qpdf` object-stream cleanup or raster DPI/quality presets | `_compressed` |
| **Repair PDF** | `/pdf/repair` | Optimize | Best-effort `qpdf` + `pdf-lib` xref recovery and re-parsing | `_repaired` |
| **OCR PDF** | `/pdf/ocr` | Optimize | Searchable PDF text recognition via lazy **Tesseract.js** WASM | `_ocr` |
| **PDF to PDF/A** | `/pdf/pdf-to-pdfa` | Optimize | PDF/A metadata prep & `qpdf` linearization (see archival caveat) | `_pdfa` |
| **Rotate PDF** | `/pdf/rotate` | Edit | Rotate all, odd, even, or selected pages by 90°, 180°, or 270° | `_rotated` |
| **Page numbers** | `/pdf/page-numbers` | Edit | Customizable numbering positions, ranges, and formats | `_numbered` |
| **Watermark PDF** | `/pdf/watermark` | Edit | Text or image overlays with opacity, rotation, and page scope | `_watermarked` |
| **Crop PDF** | `/pdf/crop` | Edit | Visual CropBox/MediaBox margins on one page or all pages | `_cropped` |
| **Sign PDF** | `/pdf/sign` | Edit | Draw, type, or upload visual signatures placed on any page | `_signed` |
| **Edit PDF** | `/pdf/edit` | Edit | Add text, images, vector shapes, and freehand annotations | `_edited` |
| **PDF Forms** | `/pdf/forms` | Edit | Fill AcroForm fields, add inputs/checkboxes, optional flatten | `_filled` |
| **Compare PDF** | `/pdf/compare` | Edit | Side-by-side visual page compare with extracted text diff | `—` *(view-only)* |
| **JPG to PDF** | `/pdf/jpg-to-pdf` | Convert | JPG/PNG/WebP → PDF with page size, orientation, and margins | `_images` |
| **PDF to JPG** | `/pdf/pdf-to-jpg` | Convert | Render pages to JPG/PNG at chosen DPI + ZIP export | `_page_NN` / `_pages.zip` |
| **Scan to PDF** | `/pdf/scan` | Convert | Camera/image capture with B&W, grayscale, or color filters | `clearcut_scan.pdf` |
| **HTML to PDF** | `/pdf/html-to-pdf` | Convert | Sanitized local HTML/CSS snippets, `sandbox=""` preview | `clearcut_html.pdf` |
| **PDF to Word** | `/pdf/pdf-to-word` | Convert | Extract PDF text/headings into editable DOCX (`docx`) | `.docx` |
| **PDF to PowerPoint** | `/pdf/pdf-to-powerpoint` | Convert | Export PDF pages as visual slide decks (`pptxgenjs`) | `.pptx` |
| **PDF to Excel** | `/pdf/pdf-to-excel` | Convert | Extract tabular rows into XLSX (`write-excel-file`) or CSV | `.xlsx` / `.csv` |
| **Word to PDF** | `/pdf/word-to-pdf` | Convert | Local DOCX → PDF rendering via `mammoth` + `pdf-lib` | `.pdf` |
| **PowerPoint to PDF** | `/pdf/powerpoint-to-pdf` | Convert | Local PPTX slide outline → PDF via `jszip` + `pdf-lib` | `.pdf` |
| **Excel to PDF** | `/pdf/excel-to-pdf` | Convert | Paginated XLSX/CSV tables → PDF (`read-excel-file` + `pdf-lib`) | `.pdf` |
| **Protect PDF** | `/pdf/protect` | Security | AES-256 / AES-128 password encryption via `qpdf` WASM | `_protected` |
| **Unlock PDF** | `/pdf/unlock` | Security | Remove restrictions with the valid password (`qpdf` WASM) | `_unlocked` |
| **Redact PDF** | `/pdf/redact` | Security | Permanent raster flattening + metadata strip on redacted pages | `_redacted` |
| **PDF to Markdown** | `/pdf/pdf-to-markdown` | Intelligence | Extract headings, paragraphs, and links to clean Markdown | `.md` |
| **AI Summarizer** | `/pdf/summarizer` | Intelligence | Offline extractive summary + optional BYO HTTPS/localhost API | `_summary.md` |
| **Translate PDF** | `/pdf/translate` | Intelligence | Local text extract + optional BYO HTTPS/localhost API | `_translated_<lang>.txt` |
| **Create a workflow** | `/pdf/workflows` | Workflows | Auto-merge + chained rotate, page #, watermark, compress, protect | `_workflow` |

---

## Architecture Overview

```text
src/
├── app/
│   ├── image/             # Image Suite hub (/image) — <title>ClearCut</title>
│   ├── pdf/               # PDF Suite hub (/pdf) + 32 tool routes & OG cards
│   └── <image-slug>/      # 14 Image Suite routes & OG cards
├── components/
│   ├── SiteHeader.tsx     # Image | PDF switcher, GitHub, hub-only ThemeToggle, History
│   ├── ThemeToggle.tsx    # Circular View Transition wipe + dark/light persistence
│   ├── SessionProvider.tsx# Sole owner of Session History & Send To... blob URLs
│   ├── pdf/               # PdfShell, PdfPageGrid, PdfHubGrid, PdfResultCard & 32 workspaces
│   └── tools/             # 14 Image Suite workspaces
├── lib/
│   ├── pdf-ops/           # Pure PDF ops (pdf-lib, pdfjs-dist, qpdf WASM, OCR, Office, AI)
│   ├── pdf-tools-registry.ts
│   ├── image-ops/         # Pure image processing ops
│   └── tools-registry.ts
└── workers/               # Dedicated Web Workers (bg-remover, image-ops, convert, upscale, face-detect, inpaint, pdf)
scripts/
└── copy-pdf-worker.mjs    # Syncs public/pdf.worker.min.mjs & public/qpdf.wasm (postinstall/predev/prebuild)
```

- **Cross-origin isolation:** `next.config.ts` sets `COOP: same-origin` and `COEP: credentialless`.
- **Self-hosted workers:** `pdf.worker.min.mjs` and `qpdf.wasm` are synced automatically from `node_modules` into `public/` (gitignored).

---

## Browser Limits & Honest Caveats

- **Camera RAW (`DNG`/`CR2`/`NEF`/`ARW`) deferred** (`libraw-wasm` omitted due to size, mobile RAM, and licensing).
- **PDF to PDF/A:** Catalog metadata prep & qpdf linearization only; strict ISO 19005 conformance requires external Ghostscript/veraPDF validation.
- **Office→PDF (`Word` / `PPTX` / `Excel`):** Local text/outline/table rendering via `pdf-lib`; complex layouts require a server LibreOffice worker (reserved behind `PdfServerAdapter`).
- **HTML to IMAGE / HTML to PDF:** Sanitized local snippets only; arbitrary external URLs require a server Playwright worker due to browser CORS.
- **Sign PDF & Unlock PDF:** Sign is visual placement only (not X.509 certificate signing). Unlock requires the valid password (never cracks passwords).
- **AI Summarizer / Translate PDF:** Offline extractive summary runs with zero network; LLM translation/summarization sends text **only** when you explicitly provide an HTTPS (or localhost) OpenAI-compatible endpoint & key.
- **OCR PDF:** Tesseract.js downloads language traineddata on demand and caches it locally. In CLI v3.1.0, `pdf ocr` supports both image inputs and scanned PDFs (when optional `@napi-rs/canvas` is installed; otherwise exits `4` with web link `/pdf/ocr`).
- **CLI & Agent Skill Node requirements:** `clearcut-cli` requires **Node.js `>= 20.9.0`**; `npx skills add` requires **Node.js `>= 22.20`**.
- **`onnxruntime-web` pin:** Kept pinned at `1.21.0` to match `@imgly/background-removal@1.7.0` peer requirements.
- **Known `npm audit` transitive advisory:** `@imgly/background-removal@1.7.0` bundles `zod@3.24.2` (pre-existing; never run `npm audit fix --force`). GitHub Dependabot alerts `#16` and `#17` (`image-size`) are fixed via `image-size@^2.4.0` override (`0` open alerts).

---

## Quick Start

```bash
git clone https://github.com/IamGeniusORG/ClearCut.git
cd ClearCut
npm install   # also syncs public/pdf.worker.min.mjs & public/qpdf.wasm
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (landing page with links to `/image`, `/pdf`, and `/get-started`).

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Syncs PDF workers and starts Next.js 16 dev server |
| `npx tsc --noEmit` | Strict TypeScript typechecking |
| `npm run lint` | ESLint across the repo |
| `npm run build` | Syncs PDF workers & builds static production bundle |
| `npm run start` | Serves production build locally |

---

## License & Third-Party Notices

ClearCut is licensed under **GNU AGPL-3.0** — see [LICENSE](LICENSE). Complete library, decoder, WASM, and pinned model inventory lives in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<div align="center">
  <p>Built by <a href="https://github.com/IamGeniusORG">IamGeniusORG</a> · Free, private, local-first Image &amp; PDF tools.</p>
</div>
