# ClearCut Architecture

ClearCut is a static-first, local-first bulk image suite built on **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript (strict)**, and **Tailwind CSS v4**, designed for zero-sleep deployment on **Vercel**.

## Core Architectural Principles

1. **Route-per-Tool Lazy Loading**: Each tool lives under its own App Router route (`/remove-background`, `/compress`, `/resize`, `/rotate`, `/watermark`) so heavy encoders, decoders, and ONNX models only load when opened.
2. **In-Memory Cross-Route Session (`SessionProvider`)**: Wraps `src/app/layout.tsx` to preserve **Session History** and **"Send To..."** chained files across route transitions in tab RAM only (no `localStorage`, `IndexedDB`, or backend uploads).
3. **Strict `blob:` URL Ownership**: `SessionProvider` stores raw `Blob`/`File` references and owns/revokes all `SessionHistory` object URLs. Tool routes only revoke their own local working URLs on unmount—preventing dead URLs after navigating or chaining tools.
4. **Web Workers First**: CPU-heavy batch inference and compression run inside dedicated Web Workers (`src/workers/bg-remover.worker.ts`, `src/workers/image-ops.worker.ts`) with main-thread fallback paths for browsers lacking module workers or `OffscreenCanvas`.
5. **Cross-Origin Isolation**: `next.config.ts` applies `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` to enable `SharedArrayBuffer` for multi-threaded WASM/ONNX while keeping cross-origin asset fetches safe.

## Shared Modules

- `src/lib/tools-registry.ts` — Single source of truth for route slugs, categories, accepted MIME types, icons, and export filename suffixes.
- `src/lib/onnx-shared.ts` — Shared `onnxruntime-web` logging configuration and WebGPU/WASM helper.
- `src/lib/media-utils.ts` — Format resolution (including Safari WebP fallback), SVG dimension/viewBox helpers (worker-safe, no `DOMParser`), download triggers, and formatting utilities.
- `src/lib/zip-export.ts` — Generalized collision-safe batch ZIP generator supporting per-tool suffixes (`_no_bg`, `_compressed`, `_resized`, `_rotated`, `_watermarked`).
- `src/lib/og-card.tsx` — Parameterized `next/og` `1200x630` social preview generator.
- `src/components/BatchShell.tsx` — Reusable drop/paste queue, progress bar, stop/resume, batch ZIP export, and **"Send To..."** handoff UI.
- `src/components/SessionHistoryDrawer.tsx` — Slide-over drawer for inspecting, re-downloading, removing, or piping any session output into another tool.
