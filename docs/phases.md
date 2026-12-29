# ClearCut Rollout Phases

## Phase 1 — Foundation & Quick-Win Batch Tools (Complete — Pending Manual QA)
- [x] Pre-edit audit & branch `feat/multi-tool-suite`
- [x] Shared foundation: `SessionProvider`, `SiteHeader`, `tools-registry.ts`, `onnx-shared.ts`, `media-utils.ts`, generalized `zip-export.ts`, `CompareSlider.tsx`, `og-card.tsx`, `BatchShell.tsx`, `SessionHistoryDrawer.tsx`
- [x] Tool Hub at `/` showing the 5 shipped Phase 1 tools (no dead links)
- [x] **Remove background** (`/remove-background`) preserving all existing features + "Send To..." chaining
- [x] **Rotate IMAGE** (`/rotate`) — 90° CW/CCW, 180°, Flip H/V, landscape/portrait filters
- [x] **Resize IMAGE** (`/resize`) — pixels vs. %, aspect lock, do-not-enlarge, SVG scaling
- [x] **Watermark IMAGE** (`/watermark`) — text (tiling, rotation, stroke, opacity) & image/logo overlay, 9-grid anchors
- [x] **Compress IMAGE** (`/compress`) — JPG/WebP via Canvas, PNG quantization via `upng-js`, SVG minification via `svgo/browser` (worker-backed), `CompareSlider`

## Phase 2 — Format Conversions & Animated GIFs (Planned)
- **Convert to JPG** (`/convert-to-jpg`) — native decode + matte fill, lazy HEIC/TIFF/PSD (evaluate RAW viability)
- **Convert from JPG** (`/convert-from-jpg`) — JPG → PNG/WebP/GIF, multi-JPG → animated GIF
- Animated GIF frame preservation across Rotate, Resize, and Compress

## Phase 3 — Interactive Canvas Tools (Planned)
- **Crop IMAGE** (`/crop`) — visual interactive cropper + numeric controls + uniform batch mode
- **Meme generator** (`/meme`) — locally bundled templates + caption studio
- **Photo editor** (`/editor`) — filters, frames, text, stickers, undo/redo
- **HTML to IMAGE** (`/html-to-image`) — local HTML/CSS/SVG snippet rendering + optional server adapter interface for URLs

## Phase 4 — On-Device AI & Final Polish (Planned)
- **Upscale Image** (`/upscale`) — lazy ONNX super-resolution via `onnx-shared.ts` + bicubic fallback
- **Blur face** (`/blur-face`) — on-device detection + manual blur/mosaic/blackout regions
- Per-route OG cards, accessibility audit, and mobile QA sweep
