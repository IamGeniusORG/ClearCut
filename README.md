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
- **Two full suites, one header:** Switch smoothly between **`/image` (14 tools)** and **`/pdf` (32 tools)** (`/` redirects to `/image`).
- **Dark & Light mode with circular reveal:** Hub pages (`/`, `/image`, `/pdf`) feature a Sun/Moon toggle with a smooth View Transition circular wipe and persistent `localStorage` preference carried automatically into every tool.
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

| Category | Tools & Routes |
| :--- | :--- |
| **Organize PDF** | **Merge PDF** (`/pdf/merge`), **Split PDF** (`/pdf/split`), **Organize PDF** (`/pdf/organize`) |
| **Optimize PDF** | **Compress PDF** (`/pdf/compress` — lossless qpdf + raster), **Repair PDF** (`/pdf/repair`), **OCR PDF** (`/pdf/ocr` — lazy Tesseract.js), **PDF to PDF/A** (`/pdf/pdf-to-pdfa`) |
| **Edit PDF** | **Rotate PDF** (`/pdf/rotate`), **Page numbers** (`/pdf/page-numbers`), **Watermark PDF** (`/pdf/watermark`), **Crop PDF** (`/pdf/crop`), **Sign PDF** (`/pdf/sign`), **Edit PDF** (`/pdf/edit`), **PDF Forms** (`/pdf/forms`), **Compare PDF** (`/pdf/compare`) |
| **Convert PDF** | **JPG to PDF** (`/pdf/jpg-to-pdf`), **PDF to JPG** (`/pdf/pdf-to-jpg`), **Scan to PDF** (`/pdf/scan`), **HTML to PDF** (`/pdf/html-to-pdf`), **PDF to Word** (`/pdf/pdf-to-word`), **PDF to PowerPoint** (`/pdf/pdf-to-powerpoint`), **PDF to Excel** (`/pdf/pdf-to-excel`), **Word to PDF** (`/pdf/word-to-pdf`), **PowerPoint to PDF** (`/pdf/powerpoint-to-pdf`), **Excel to PDF** (`/pdf/excel-to-pdf`) |
| **PDF Security** | **Protect PDF** (`/pdf/protect` — AES-256/128 via qpdf), **Unlock PDF** (`/pdf/unlock` — valid password required), **Redact PDF** (`/pdf/redact` — true raster flattening + metadata strip) |
| **PDF Intelligence** | **PDF to Markdown** (`/pdf/pdf-to-markdown`), **AI Summarizer** (`/pdf/summarizer` — offline extractive + optional BYO key), **Translate PDF** (`/pdf/translate` — local extract + optional BYO key) |
| **Workflows** | **Create a workflow** (`/pdf/workflows` — auto-merge + chained local pipeline) |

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
- **OCR PDF:** Tesseract.js downloads language traineddata on demand and caches it in IndexedDB.
- **Known `npm audit` transitive advisories:** `@imgly/background-removal` → `zod` (pre-existing; never run `npm audit fix --force`) and `pptxgenjs` → `image-size` (only ever receives client-rendered JPEG data URLs).

---

## Quick Start

```bash
git clone https://github.com/IamGeniusORG/ClearCut.git
cd ClearCut
npm install   # also syncs public/pdf.worker.min.mjs & public/qpdf.wasm
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (redirects to `/image`; click **PDF** in the header for `/pdf`).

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
