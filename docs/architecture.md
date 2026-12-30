# ClearCut Architecture

ClearCut is a static-first, local-first bulk image suite built on **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript (strict)**, and **Tailwind CSS v4**, designed for zero-sleep deployment on **Vercel**.

## Core Architectural Principles

1. **Route-per-Tool Lazy Loading**: Each of the **13 tools** lives under its own App Router route (`/remove-background`, `/compress`, `/resize`, `/rotate`, `/watermark`, `/convert-to-jpg`, `/convert-from-jpg`, `/crop`, `/meme`, `/editor`, `/html-to-image`, `/upscale`, `/blur-face`) so heavy encoders, decoders, WASM runtimes, and ONNX models only load when opened.
2. **In-Memory Cross-Route Session (`SessionProvider`)**: Wraps `src/app/layout.tsx` to preserve **Session History** and **"Send To..."** chained files across route transitions in tab RAM only (no `localStorage`, `IndexedDB`, or backend uploads).
3. **Strict `blob:` URL Ownership**: `SessionProvider` stores raw `Blob`/`File` references and owns/revokes all `SessionHistory` object URLs. Tool routes (including `AnimatedGifBuilder`'s temporary frame and preview URLs) only revoke their own local working URLs on unmount—preventing dead URLs after navigating or chaining tools.
4. **Web Workers First**: CPU-heavy batch inference, image ops, format decoding (HEIC/TIFF/PSD), animated GIF frame compositing/encoding, tiled super-resolution, and face detection run inside dedicated Web Workers (`src/workers/bg-remover.worker.ts`, `src/workers/image-ops.worker.ts`, `src/workers/convert.worker.ts`, `src/workers/upscale.worker.ts`, `src/workers/face-detect.worker.ts`) with main-thread/bicubic fallback paths where appropriate.
5. **Cross-Origin Isolation**: `next.config.ts` applies `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` to enable `SharedArrayBuffer` for multi-threaded WASM/ONNX while keeping cross-origin asset fetches safe.

## Shared Modules

- `src/lib/tools-registry.ts` — Single source of truth for route slugs, categories, accepted MIME types, icons, and export filename suffixes.
- `src/lib/onnx-shared.ts` — Shared `onnxruntime-web` logging configuration and WebGPU/WASM helper.
- `src/lib/media-utils.ts` — Format resolution (including Safari WebP fallback), format detectors (GIF/HEIC/TIFF/PSD/SVG), SVG dimension/viewBox helpers (worker-safe, no `DOMParser`), download triggers, and formatting utilities.
- `src/lib/zip-export.ts` — Generalized collision-safe batch ZIP generator with known-suffix deduplication (`_no_bg`, `_compressed`, `_resized`, `_rotated`, `_watermarked`, `_to_jpg`, `_from_jpg`, `_animated`, `_cropped`, `_meme`, `_edited`, `_html_img`, `_upscaled`, `_blurred`, `_clearcut`).
- `src/lib/image-ops/upscale.ts` & `upscale-client.ts` — Pinned `realesr-general-x4v3.onnx` config, overlapping tile planner, linear feather blending, `4096 px / 16 MP` guardrail, and Catmull-Rom bicubic fallback.
- `src/lib/image-ops/blur-face.ts` & `face-detect-client.ts` — Pinned YuNet config, BGR `[0, 255]` tensor builder, 3-stride anchor/NMS decoder, padding/coordinate mapping, and blackout/pixelate/blur pixel ops.
- `src/lib/image-ops/crop.ts` — Natural↔display crop coordinate math, aspect-ratio drag clamping, pure RGBA frame cropper (`cropRgbaFrame`), and animated GIF cropper.
- `src/lib/image-ops/meme-templates.ts` — 8 locally bundled vector SVG meme starter templates (zero external URLs).
- `src/lib/image-ops/editor-render.ts` — Serializable `EditorState` snapshot model (for memory-safe undo/redo) and full-resolution Canvas 2D renderer (filters, warmth, vignette, frames, vector shapes, text).
- `src/lib/image-ops/html-sanitize.ts` — Regex-based XSS sanitizer, external resource URL detector, sandboxed `srcDoc` builder, XML-safe SVG `<foreignObject>` wrapper, and export pixel guardrail (`4096px` / `16MP`).
- `src/lib/image-ops/gif.ts` — Full GIF89a logical-canvas compositing (`omggif`), pure RGBA rotation/bilinear resize, alpha-safe `rgba4444` + `dispose: 2` encoding (`gifenc`), frame thinning, and memory guardrails (`MAX_GIF_FRAMES = 200`, `MAX_GIF_SIDE = 2048`).
- `src/lib/decoders/format-decoders.ts` — Lazy worker-only decoders for HEIC/HEIF (`heic-decode` + `libheif-js/wasm-bundle`), TIFF (`utif2`), and flat-composite PSD (`ag-psd` with explicit missing-preview errors), capped at `8192px` / `40MP`.
- `src/lib/image-ops/convert.ts` & `convert-client.ts` — Convert to/from JPG and animated GIF builder client with cancelable `convert.worker.ts` management.
- `src/lib/og-card.tsx` — Parameterized `next/og` `1200x630` social preview generator.
- `src/components/BatchShell.tsx` — Reusable drop/paste queue, progress bar, stop/resume, batch ZIP export, and **"Send To..."** handoff UI.
- `src/components/SessionHistoryDrawer.tsx` — Slide-over drawer for inspecting, re-downloading, removing, or piping any session output into another tool.
