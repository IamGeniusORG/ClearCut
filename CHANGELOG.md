# Changelog

All notable changes to ClearCut are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.1.0] — Pending release tag

### Added & Improved — Tier 2 Raster CLI, Local MCP Server & Minimalistic UX
- **Compact `clearcut list` & `--ready` filter:** Default `clearcut list` prints a clean ~12-line human summary grouped by suite instead of 450 lines of JSON. Keep `--json` for full machine-readable output and `--ready` to filter to executable CLI commands.
- **Minimal `SKILL.md` frontmatter:** Shortened YAML `description` to one crisp line so `npx skills add` renders cleanly while keeping full trigger details inside `SKILL.md` body and `references/*.md`.
- **Tier 2 Image Raster Engine (`sharp@^0.35.6`, `optionalDependencies`):** Added `image compress` (auto-routes SVG→`svgo`, raster→`sharp`), `image resize`, `image crop`, `image rotate`, `image convert-to-jpg`, `image convert-from-jpg`, `image watermark`, `image meme`, and `image editor` — exiting cleanly with code `4` if `sharp` is unavailable.
- **PDF Rasterization & Scanned PDF OCR (`@napi-rs/canvas@^1.2.1`, `optionalDependencies`):** Added `pdf pdf-to-jpg`, `pdf pdf-to-powerpoint`, permanent raster `pdf redact`, and upgraded `pdf ocr` to accept both images and scanned PDFs with `--dpi`, `--max-pages`, and single-open-`PDFDocumentProxy` safety.
- **Local Stdio MCP Server (`packages/mcp`):** Added `clearcut-mcp-server` built on official MCP SDK v2 (`@modelcontextprotocol/server@^2.4.0`) with repeatable `--allow-dir <path>` symlink-safe sandboxing.
- **Landing & Docs polish:** Updated `/` CLI snippet to point to `npx clearcut-cli@latest list` and live npm availability.

## [3.0.1] — `clearcut-cli` npm metadata & landing cleanup

### Fixed & Changed
- **`clearcut-cli@3.0.1` (`f51a96b`):** Normalized `bin` (`dist/bin.js`) and `repository.url` (`git+https://github.com/IamGeniusORG/ClearCut.git`) for npm publishing.
- **Minimal landing page, `/pdf` copy & security override (`PR #15`, `98028da`):** Simplified `/`, aligned `/pdf` hero copy with `/image`, added `Home` navigation back to `/`, enforced `"ClearCut"` tab titles, and resolved Dependabot alerts `#16` & `#17` via `image-size@^2.4.0` override (`0` open alerts).

## [3.0.0] — Released (`v3.0.0`)

### Added — Dual-Audience Foundation, Standalone CLI & Universal Agent Skill
- **`@clearcut/core` (`packages/core/`):** Zero-dependency runtime-agnostic `TOOL_MANIFEST` covering all **46 tools** (`14` Image + `32` PDF), adapter interfaces (`drivers.ts`), suffix/URL/error helpers (`safety.ts`), and `range-parser.ts`.
- **`clearcut-cli` (`packages/cli/`):** Standalone npm package bundling `@clearcut/core` into `dist/core/` (`prepare-pack.mjs`), shipping **24 Tier 1 PDF commands** + **`image compress-svg`**, `info`, and `list --json` with zero native C++ deps, atomic writes, `--dry-run`, `--offline`, `--password-env` / `--password-stdin`, strict `--json` stdout, and exit codes `0`–`5`. *(Note: CLI v3.0.0 `pdf ocr` accepts image inputs only; scanned PDF rasterization arrives in v3.1.0.)*
- **Universal Agent Skill (`skills/clearcut/`):** Pure Markdown `SKILL.md` (`57` lines, `agentskills.io` spec) + `references/` (`pdf-tools.md`, `image-tools.md`, `workflows.md`, `caveats.md`) compatible with Claude Code, Codex, Antigravity, and OpenCode (`npx skills add IamGeniusORG/ClearCut -g`).
- **Editorial Landing Page (`/`) & `/get-started`:** Replaced `/` redirect with a static `Newsreader` serif editorial page featuring dark/light parity via `ThemeToggle`, sticky scroll-spy rail, copyable `npx skills add` install bar, 2-column setup fork (agent prompt + `PowerShell`/`macOS`/`Linux` tabs), realistic pasted-file **Agent in Action** demos (**PDF Summary**, **Compress PDF / Image**, **Page-Range Splitter**, **SVG Optimizer**, **CLI JSON Output**), searchable 46-tool explorer, and a 3-column `/get-started` guide with `<details>` accordions and `Copy section as Markdown` pills (`102` total static routes).
- **CI & Verification:** Added `scripts/verify-manifest.mjs`, promoted CLI golden fixture suite to `packages/cli/test/cli.test.mjs` (`test:cli`), and wired `build:core`, `build:cli`, `verify:manifest`, and `test:cli` into `.github/workflows/ci.yml`.
- **Accessibility:** Added semantic `<h1 className="sr-only">` titles on `/meme` and `/html-to-image`.

## [2.1.0] — Merged via PR #12 & PR #13

### Added — PDF Suite (32 Tools), Route Split & Dark/Light Mode
- **Complete 32-tool PDF Suite (`/pdf/*`)** across 4 phases with dedicated Open Graph cards (`101` total static routes):
  - **Phase 1 (8 Core JS):** Merge, Split, Organize, Rotate, Page numbers, Watermark, JPG to PDF, PDF to JPG (`pdf-lib@1.17.1`, `pdfjs-dist@5.4.624`, self-hosted `/pdf.worker.min.mjs`, `pdf.worker.ts`).
  - **Phase 2 (11 Editing & Utilities):** Crop, Compress (lossless qpdf + raster), Repair, Sign (visual), Edit, Redact (true raster flatten + metadata strip), Forms, Compare (sequential single-doc rendering workaround for `pdfjs-dist` v5 static `PagesMapper`), Scan, PDF to Markdown, Workflows.
  - **Phase 3 (4 WASM & OCR):** Protect (AES-256/128 via `@mssio/qpdf-wasm@1.1.0` `/qpdf.wasm`), Unlock (authorized password only), OCR (`tesseract.js@7.0.0`), PDF to PDF/A (metadata prep + linearize).
  - **Phase 4 (9 Office, HTML & AI):** HTML to PDF (sanitized snippet + `sandbox=""` preview), PDF↔Word (`docx`/`mammoth`), PDF↔PowerPoint (`pptxgenjs`/`jszip`), PDF↔Excel (`write-excel-file`/`read-excel-file`/CSV), AI Summarizer (offline extractive + optional BYO HTTPS/localhost key), Translate PDF (local extract + optional BYO key).
- **Compact Tapered `/pdf` Hub:** Wide `max-w-[1800px]` `6 + 6 + 6 + 6 + 5 + 3` centered inverted-pyramid grid with zero truncated titles at `1440px` and `1920px`.
- **Route Split & Tab Titles:** Image Suite hub moved to `/image` (`/` redirects `307` → `/image`); both `/image` and `/pdf` use absolute browser tab title `ClearCut`. Header adds compact `Image | PDF` switcher.
- **Dark / Light Mode Toggle:** Hub-only Sun/Moon toggle (`/`, `/image`, `/pdf`) with circular View Transition wipe animation originating from the button, dark tooltip pill, zero-flash `localStorage` inline bootstrap script, and Tailwind v4 semantic light-mode palette overrides inherited by all 46 tools.
- **Security Hardening:** Stripped `<style>`, `srcset`, non-`data:image/` `src`, and `javascript:`/`vbscript:`/`data:` `href` inside `html-to-pdf` preview sanitizer; enforced HTTPS-or-localhost scheme validation for opt-in BYO LLM API endpoints.
- **Worker Sync Automation:** Added `scripts/copy-pdf-worker.mjs` (`postinstall`, `predev`, `prebuild`) to sync `public/pdf.worker.min.mjs` and `public/qpdf.wasm`.

### Released — `2.0.0` (14-Tool Image Suite)

#### Added
- **Tool Hub & Shared Session Architecture (Phase 1)**
  - Category-filterable Tool Hub landing page at `/` (`All`, `Optimize`, `Edit`, `Convert`, `Security`, `Create`).
  - `SessionProvider` owning cross-route **Session History** and **"Send To..."** chaining strictly in tab memory (zero uploads, deterministic `blob:` URL revocation).
  - Reusable `BatchShell`, `SiteHeader` (with `← Back to tools` sub-bar), `CompareSlider`, `tools-registry.ts`, `onnx-shared.ts`, and collision-safe `zip-export.ts`.
  - Shipped **Remove background** (`/remove-background`), **Compress IMAGE** (`/compress` — Canvas + `upng-js` + `svgo/browser`), **Resize IMAGE** (`/resize` — pixels/%, aspect lock, SVG `viewBox` preservation), **Rotate IMAGE** (`/rotate` — orientation scope filters), and **Watermark IMAGE** (`/watermark` — text/logo, tiling, 9-grid anchors).
- **Format Conversions & Animated GIFs (Phase 2)**
  - **Convert to JPG** (`/convert-to-jpg`) with matte background picker, EXIF orientation support, and lazy worker-only decoders for **HEIC/HEIF** (`libheif-js` LGPL-3.0 fallback), **TIFF** (`utif2`), and **PSD** (`ag-psd` with worker-safe `initializeCanvas`). Camera RAW intentionally deferred.
  - **Convert from JPG** (`/convert-from-jpg`) with batch JPG/PNG/WebP → PNG/WebP/single-frame GIF plus **Create Animated GIF** builder (drag & arrow reorder, per-frame/global delays, loop count, live preview, cancelable worker).
  - Full animated GIF frame preservation (disposal compositing, logical screen dims, alpha-safe `rgba4444` encoding) across **Rotate**, **Resize**, and **Compress** (with `gifColors`, `gifFrameStep`, and keep-original safeguard).
- **Interactive Canvas Tools (Phase 3)**
  - **Crop IMAGE** (`/crop`) with 8-handle visual cropper (`touch-none`), rule-of-thirds, 7 aspect presets, arrow-key nudging, animated GIF cropping, and batch aspect-ratio crop mode.
  - **Meme generator** (`/meme`) with 8 locally bundled SVG starter templates (zero hotlinks), draggable text layers, outlines, caps, and opacity.
  - **Photo editor** (`/editor`) with 8 adjustments, 6 presets, 4 frames (including Polaroid caption), draggable text/vector shapes, bounded 40-step serializable Undo/Redo, and full-resolution export.
  - **HTML to IMAGE** (`/html-to-image`) with sandboxed preview (`sandbox=""`), XSS sanitization, external resource CORS warning, unused `UrlCaptureAdapter` interface, and `1x`/`2x` PNG/JPG/WebP/SVG export.
- **On-Device AI, Final Polish & Open-Source Launch Kit (Phase 4)**
  - **Upscale Image** (`/upscale`) using lazily fetched `realesr-general-x4v3.onnx` (BSD-3-Clause, 4.65 MB, pinned commit SHA) with tiled overlap-blended WebGPU/WASM inference, `4096 px / 16 MP` cap, and automatic Catmull-Rom bicubic fallback.
  - **Blur face** (`/blur-face`) using lazily fetched `face_detection_yunet_2023mar.onnx` (MIT, 227 KB, pinned commit SHA) with exact BGR `[0, 255]` 3-stride NMS decoding, expand padding, manual `touch-none` redaction boxes, and Blur / Pixelate / Blackout styles.
  - **Remove watermark** (`/remove-watermark`) using lazily fetched `migan_pipeline_v2.onnx` (MIT, 26.8 MB, pinned commit SHA) for focused-crop neural inpainting alongside instant Fast Inpaint, Seamless Heal, and De-blend Overlay modes, zoom (`1×–3×`), and keyboard shortcuts.
  - Zoomable `CompareSlider` (`1× / 2× / 4×`), GIF timeline helpers (Duplicate, Reverse, total duration readout), and SVG main-thread decode fixes for `/watermark` and `/convert-to-jpg`.
  - Dedicated `opengraph-image.tsx` cards for all **14/14** tool routes.
  - Canonical GNU **AGPL-3.0** `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, issue templates (with Discussions config), and PR template.
