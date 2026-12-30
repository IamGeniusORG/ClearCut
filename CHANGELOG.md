# Changelog

All notable changes to ClearCut are documented in this file. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned Release — `1.0.0` (Multi-Tool Local-First Suite)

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
