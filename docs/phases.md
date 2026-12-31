# ClearCut Rollout Phases

## Phase 1 — Foundation & Quick-Win Batch Tools (Complete — Committed on `feat/multi-tool-suite` as `5c2da58`)
- [x] Pre-edit audit & branch `feat/multi-tool-suite`
- [x] Shared foundation: `SessionProvider`, `SiteHeader` (with `← Back to tools` sub-bar), `tools-registry.ts`, `onnx-shared.ts`, `media-utils.ts`, generalized `zip-export.ts`, `CompareSlider.tsx`, `og-card.tsx`, `BatchShell.tsx`, `SessionHistoryDrawer.tsx`
- [x] Tool Hub at `/` showing shipped tools only (no dead links)
- [x] **Remove background** (`/remove-background`) preserving all existing features + "Send To..." chaining
- [x] **Rotate IMAGE** (`/rotate`) — 90° CW/CCW, 180°, Flip H/V, landscape/portrait filters
- [x] **Resize IMAGE** (`/resize`) — pixels vs. %, aspect lock, do-not-enlarge, SVG scaling
- [x] **Watermark IMAGE** (`/watermark`) — text (tiling, rotation, stroke, opacity) & image/logo overlay, 9-grid anchors
- [x] **Compress IMAGE** (`/compress`) — JPG/WebP via Canvas, PNG quantization via `upng-js`, SVG minification via `svgo/browser` (worker-backed), `CompareSlider`

## Phase 2 — Format Conversions & Animated GIFs (Complete — Uncommitted for Review)
- [x] **Convert to JPG** (`/convert-to-jpg`) — quality slider, matte color picker, EXIF-aware native decode (PNG/WebP/SVG/BMP/static GIF/Safari HEIC), lazy worker-only decoders for **HEIC/HEIF** (`heic-decode` + `libheif-js`), **TIFF** (`utif2`), and **PSD** (`ag-psd`)
- [x] **Convert from JPG** (`/convert-from-jpg`) — batch JPG/PNG/WebP → PNG, WebP (Safari fallback), or single-frame GIF + **Create Animated GIF** builder (drag & arrow reorder, global/per-frame delay ms, loop count, fit/cover, matte color, live preview, cancelable worker)
- [x] **Animated GIF frame preservation** across **Rotate**, **Resize**, and **Compress** (full sub-frame + disposal compositing, logical screen dimension checks, normalized centisecond→ms delays, alpha-safe `rgba4444` encoding, `gifColors` & `gifFrameStep` compress options)
- [x] Compress larger-than-original safeguard (same-format outputs automatically fall back to original bytes; cross-format inflation flagged clearly)
- [x] Chained export suffix deduplication (`_no_bg`, `_compressed`, `_resized`, `_rotated`, `_watermarked`, `_to_jpg`, `_from_jpg`, `_animated`, `_clearcut`)
- [x] Route-level Open Graph cards for `/convert-to-jpg` and `/convert-from-jpg`
- [ ] *Deferred:* **Camera RAW (DNG/CR2/NEF/ARW)** — `libraw-wasm` intentionally omitted due to 25–80 MB input sizes, mobile RAM / single-threaded WASM stalls, and LGPL-2.1/CDDL licensing

## Phase 3 — Interactive Canvas Tools (Complete — Uncommitted for Review)
- [x] **Crop IMAGE** (`/crop`) — single-image visual cropper (8 drag handles, `touch-none`, rule-of-thirds, 7 aspect presets, natural X/Y/W/H inputs, center/reset, arrow-key nudging, animated GIF frame cropping) + batch centered aspect-ratio crop mode
- [x] **Meme generator** (`/meme`) — 8 locally bundled vector SVG templates (zero hotlinks), custom upload/`Ctrl+V`, draggable text layers with touch support, font/size/stroke/opacity/uppercase/align controls, full-resolution export
- [x] **Photo editor** (`/editor`) — focused single-image editor with 8 adjustments, 6 presets, 4 frame styles (including Polaroid caption), draggable text & 4 vector shapes, lightweight serializable Undo/Redo (`40` steps, slider coalescing), full-resolution export, `CompareSlider`
- [x] **HTML to IMAGE** (`/html-to-image`) — local HTML/CSS/SVG snippet & file mode, sandboxed `<iframe sandbox="" srcDoc={...}>` preview, XSS sanitizer stripping scripts/handlers/`javascript:` URLs, external URL warning, unused `UrlCaptureAdapter` interface, `1x`/`2x` export with safety caps
- [x] Zero new npm packages installed; route-level metadata & Open Graph cards added for all 4 routes; suffix deduplication extended (`_cropped`, `_meme`, `_edited`, `_html_img`)

## Phase 4 — On-Device AI, Final Polish & Open-Source Launch Kit (Complete — Uncommitted for Review)
- [x] **Upscale Image** (`/upscale`) — pinned `realesr-general-x4v3.onnx` (BSD-3-Clause, 4.65 MB, lazy worker + Cache API + WebGPU→WASM fallback), tiled inference with overlap feathering, `4096 px / 16 MP` guardrail, instant Catmull-Rom bicubic fallback
- [x] **Blur face** (`/blur-face`) — pinned `face_detection_yunet_2023mar.onnx` (MIT, 227 KB, lazy worker + Cache API), exact BGR `[0, 255]` `[1, 3, 640, 640]` preprocessing & 3-stride NMS decoding, confidence threshold + expand padding, manual `touch-none` redaction boxes, Blur / Pixelate / Blackout, `CompareSlider`
- [x] All **13/13 active tools** registered in `tools-registry.ts` with dedicated `opengraph-image.tsx` cards (added `/compress`, `/resize`, `/rotate`, `/watermark`, `/upscale`, `/blur-face`)
- [x] Mobile/Safari polish: 16 MP canvas-size warnings in `EditorWorkspace` & `MemeWorkspace`, footer links to License / Third-Party Notices / Privacy & Security
- [x] Open-source launch kit: canonical **AGPL-3.0** `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/` issue & PR templates, finalized `README.md` with accurate `IamGeniusORG/ClearCut` clone URL

## Phase 5 — Post-Launch Polish & Remove Watermark (Complete — Merged on `main`)
- [x] **Remove watermark** (`/remove-watermark`) — pinned `migan_pipeline_v2.onnx` (MIT, 26.8 MB cached once) + Fast Inpaint / Seamless Heal / De-blend Overlay, zoom (`1×–3×`), keyboard shortcuts (`B`/`R`/`E`/`[`/`]`/`Ctrl+Z`/`Ctrl+Shift+Z`)
- [x] Zoomable `CompareSlider` (`1×`/`2×`/`4×`), GIF timeline helpers (Duplicate, Reverse, total duration), SVG main-thread decode fixes for `/watermark` & `/convert-to-jpg`, WASM thread cap + tensor `.dispose()` hardening
- [x] Formalized header/hero branding, Dependabot security overrides (`css-select@7.0.0`, `css-what@8.1.0`, `domutils@4.1.2`), released `v2.0.0`

## PDF Suite Expansion (Scaffolded — Ready for PDF Phase 1)
- [x] Scaffolded `src/lib/pdf-ops/types.ts`, `src/lib/pdf-ops/index.ts`, `src/lib/pdf-tools-registry.ts` (all 31 iLovePDF tools + Workflows cataloged as `PLANNED_PDF_TOOLS`), and optional `suite?: "image" | "pdf"` field on `ToolDefinition`
- [x] Authored complete blueprint in [`docs/pdf-suite-roadmap.md`](pdf-suite-roadmap.md) (no dead links or placeholder cards exposed on `/`)


## Backlog / Next Discussion
- [ ] **Futuristic Showcase Landing Page (`/`)** — Design a sleek showcase landing page at `/` demonstrating ClearCut's 14 Image Suite + 32 PDF Suite tools (keep reminding user until tackled; currently `/` redirects to `/image`).
