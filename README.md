<div align="center">

<a href="https://clearcut-khaki.vercel.app/">
  <img src="src/app/icon.svg" alt="ClearCut Logo" width="84" height="84" />
</a>

<h1>ClearCut</h1>

<p><strong>Drop. Edit. Done.</strong></p>

<p>
  Browser-based, local-first <strong>14-tool bulk image suite</strong>.<br />
  Powered by <strong>Next.js 16</strong>, <strong>Web Workers</strong>, and <strong>on-device WebGPU / WASM</strong> — no uploads, no sign-ups.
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
  <a href="#tools">Tools</a> ·
  <a href="#why-clearcut">Why ClearCut</a> ·
  <a href="#architecture-overview">Architecture</a> ·
  <a href="#browser-limits--honest-caveats">Browser Limits</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#contributing">Contributing</a> ·
  <a href="#license--third-party-notices">License</a>
</p>

<!--
Optional visual upgrade once recorded:
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.png" />
  <img alt="ClearCut local-first bulk image editing suite" src="docs/assets/hero-dark.png" width="100%" />
</picture>
-->

</div>

---

<!--
Optional 5-10 second workflow clip once recorded (Remove BG -> Send To -> Resize -> Compress -> ZIP):
<p align="center">
  <img src="docs/assets/clearcut-workflow.gif" alt="Chaining Remove Background to Resize, Compress, and ZIP in ClearCut" width="90%" />
</p>
-->

## Why ClearCut?

Most bulk image editors upload your files to remote servers, put batch sizes behind monthly subscriptions, or cap daily credits. ClearCut flips that model by running processing locally inside your browser tab:

- **Private by architecture:** Images, canvases, and exported blobs stay strictly in tab memory (`blob:` URLs) and clear when you refresh or close the tab. No image uploads, no accounts, and no tracking cookies.
- **No upload round trips:** Hardware-accelerated WebGPU and multi-threaded WASM inside dedicated Web Workers keep batch jobs responsive without waiting on server queues.
- **Cross-tool chaining (`Send To...`):** Pipe outputs straight from one tool into the next—*Remove Background → Resize → Compress → Watermark → ZIP*—without downloading and re-uploading files between steps.
- **Always awake & self-hostable:** Static-first Next.js App Router architecture deploys cleanly on Vercel with no environment variables or backend servers to maintain.

---

## Tools

Try ClearCut immediately with no sign-up or installation: **[https://clearcut-khaki.vercel.app/](https://clearcut-khaki.vercel.app/)**

All 14 tools share in-memory **Session History**, drag-and-drop and `Ctrl+V` / `Cmd+V` paste support, collision-safe ZIP exports, and dedicated Open Graph cards.

| Tool | Route | Category | Formats & Capabilities | Export Suffix |
| :--- | :--- | :--- | :--- | :--- |
| **Compress IMAGE** | `/compress` | Optimize | JPG, WebP, PNG quantization (`upng-js`), SVG (`svgo`, preserves `viewBox`), animated GIF (`gifColors`, `gifFrameStep`), auto keep-original safeguard | `_compressed` |
| **Resize IMAGE** | `/resize` | Optimize | Pixels or percentage, aspect-ratio lock, do-not-enlarge cap, SVG dimension/`viewBox` scaling, animated GIF frame resize | `_resized` |
| **Upscale Image** *(AI)* | `/upscale` | Optimize | 2× / 4× via tiled **`realesr-general-x4v3.onnx`** (4.65 MB cached once) with overlap feathering, `4096 px / 16 MP` cap, and instant Catmull-Rom bicubic fallback | `_upscaled` |
| **Remove background** *(AI)* | `/remove-background` | Edit | On-device neural segmentation (`@imgly/background-removal`), Fast / Balanced / High Detail presets, instant Transparent / Solid Color backdrop swap, PNG / WebP / JPG | `_no_bg` |
| **Crop IMAGE** | `/crop` | Edit | Visual 8-handle cropper (`touch-none`), rule-of-thirds grid, 7 aspect presets, exact `X/Y/W/H` inputs, arrow-key nudging, animated GIF crop, batch aspect crop | `_cropped` |
| **Rotate IMAGE** | `/rotate` | Edit | 90° CW/CCW, 180°, Flip H/V; **All / Landscape only / Portrait only** scope filter (reads logical canvas dimensions); animated GIF frame preservation | `_rotated` |
| **Photo editor** | `/editor` | Edit | 8 lighting/color/vignette adjustments, 6 presets, 4 frames (including Polaroid caption), draggable text & local vector shapes, coalesced 40-step Undo/Redo, full-res export | `_edited` |
| **Meme generator** | `/meme` | Create | 8 locally bundled vector SVG templates (zero hotlinks) + custom upload/`Ctrl+V`, draggable text layers with outline, caps, and opacity controls | `_meme` |
| **Convert to JPG** | `/convert-to-jpg` | Convert | Quality slider, matte color picker, EXIF orientation support, native PNG/WebP/SVG/BMP/static GIF + lazy worker decoders for **HEIC/HEIF**, **TIFF**, and **PSD** | `_to_jpg` |
| **Convert from JPG** | `/convert-from-jpg` | Convert | Batch JPG/PNG/WebP → PNG, WebP (Safari fallback), or single-frame GIF; **Create Animated GIF** maker (reorderable frames, delays, loop count, live preview) | `_from_jpg` / `_animated` |
| **HTML to IMAGE** | `/html-to-image` | Convert | Sanitized local HTML/CSS/SVG snippet & file mode, sandboxed preview (`sandbox=""`), viewport presets, `1x`/`2x` scale, PNG/JPG/WebP/SVG export | `_html_img` |
| **Watermark IMAGE** | `/watermark` | Security | Text (with tiled grid mode) or logo overlay, 9-grid position anchors, padding/opacity/rotation/stroke, live re-compositing without re-decoding | `_watermarked` |
| **Blur face** *(AI)* | `/blur-face` | Security | On-device **YuNet** ONNX face detection (227 KB cached once) + manual `touch-none` redaction boxes, Blur / Pixelate / Blackout, padding & intensity controls | `_blurred` |
| **Remove watermark** *(AI)* | `/remove-watermark` | Edit | On-device **MI-GAN** neural inpainting (26.8 MB cached once, `0 = remove` mask, unmasked pixels preserved) + Fast Inpaint / Seamless Heal / De-blend Overlay, Brush/Box/Erase, zoom (`1×–3×`), keyboard shortcuts | `_clean` |

---

## Architecture Overview

ClearCut splits the studio into a fast landing hub, a cross-route in-memory session provider, and lazy-loaded worker engines so heavy decoders and AI weights only download on the routes that need them.

```text
src/
├── app/                   # App Router pages & 14/14 per-route static Open Graph cards
├── components/
│   ├── SessionProvider.tsx    # Sole owner of shared Session History & Send To... blob URLs
│   ├── BatchShell.tsx         # Shared upload/paste zone, progress queue, stop/resume, ZIP export
│   ├── CompareSlider.tsx      # Reusable before/after inspector modal
│   ├── SiteHeader.tsx         # Single-row mobile-first header + History drawer trigger
│   ├── ToolHubGrid.tsx        # Category-filterable landing hub + license/security footer
│   └── tools/                 # Per-tool workspace UIs
├── lib/
│   ├── tools-registry.ts      # Single source of truth for routes, categories, suffixes & MIME types
│   ├── onnx-shared.ts         # Shared onnxruntime-web setup, logging, Cache API fetch, WebGPU/WASM fallback
│   ├── media-utils.ts         # Safari WebP fallback, SVG helpers, canvas & timing utilities
│   ├── zip-export.ts          # Collision-safe ZIP builder with 14+ suffix deduplication
│   ├── decoders/              # Lazy HEIC/HEIF, TIFF, and PSD decoders
│   └── image-ops/             # Pure processing modules (GIF, crop, resize, rotate, upscale, blur, inpaint, sanitize)
├── workers/               # Dedicated Web Workers (bg-remover, image-ops, convert, upscale, face-detect, inpaint)
└── types/                 # Shared TypeScript interfaces & minimal module declarations
```

- **Cross-origin isolation:** `next.config.ts` sets `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` to enable `SharedArrayBuffer` for multi-threaded WASM/ONNX while still permitting CORS model fetches.
- **Lazy chunk isolation:** Heavy WASM codecs (`libheif-js`) and ONNX workers load strictly inside their own tool routes—keeping `/` and unrelated routes light.

---

## Browser Limits & Honest Caveats

- **Camera RAW (`DNG`/`CR2`/`NEF`/`ARW`) deferred:** `libraw-wasm` is intentionally omitted due to 25–80 MB input sizes, mobile RAM / single-threaded WASM stalls, and extra copyleft licensing.
- **HTML to IMAGE external URLs:** Capturing arbitrary external URLs directly in the browser is blocked by CORS and same-origin rules. ClearCut stays zero-server with local snippet/file rendering; an unused `UrlCaptureAdapter` interface exists in `src/types/studio.ts` for optional future server-worker integration. Safari and Firefox also apply stricter SVG `<foreignObject>` rendering rules than Chromium.
- **Safari & iOS quirks:** iOS Safari ignores `COEP: credentialless` (running workers single-threaded cleanly) and falls back to PNG on `canvas.toBlob("image/webp")`—handled via `resolveBlobFormat`. Animated GIF processing caps at `200` frames and `2048 px` (`64–1200 px` in the Animated GIF builder); Upscale, Photo Editor, and Meme guard/warn above `16 MP`.
- **PSD & pre-conversion previews:** PSD files saved without Photoshop's *Maximize Compatibility* option lack composite pixel data and return an inline error. Chromium cannot preview raw HEIC/TIFF/PSD thumbnails before conversion, though Safari renders HEIC natively without downloading `libheif-js`.
- **Third-party upscale model host:** `realesr-general-x4v3.onnx` is fetched lazily from a third-party Hugging Face re-host (`Heliosoph/realesrgan-onnx`). If ever unavailable, `/upscale` falls back automatically to Catmull-Rom bicubic scaling with an inline notice.

---

## Quick Start

### Prerequisites

- **Node.js 20+** and **npm**

### Run Locally

```bash
git clone https://github.com/IamGeniusORG/ClearCut.git
cd ClearCut
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **First-Run Model Note:** AI tools download their pinned ONNX weights once on first use and store them in the browser `Cache API`. Non-AI tools download zero model weights.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js 16 dev server (Turbopack) |
| `npx tsc --noEmit` | Run strict TypeScript typechecking |
| `npm run lint` | Run ESLint across the repository |
| `npm run build` | Production build & static prerender of all routes and OG cards |
| `npm run start` | Serve the production build locally |

---

## Self-Hosting (Vercel)

Deploy your own zero-config instance—no environment variables or database required:

<p>
  <a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FIamGeniusORG%2FClearCut">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

Or from your terminal:

```bash
npx vercel --prod
```

---

## Contributing

Contributions are welcome—from a new meme template or filter preset to a full browser-side tool. Read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a PR.

Adding a tool follows 4 clean steps:

1. Register metadata, category, MIME types, and export suffix in `src/lib/tools-registry.ts` (and `KNOWN_CLEARCUT_SUFFIXES` in `src/lib/zip-export.ts` + icon case in `src/components/ToolHubGrid.tsx`).
2. Add pure image logic under `src/lib/image-ops/` (and a worker handler under `src/workers/` for heavy operations).
3. Build the workspace component under `src/components/tools/` reusing `BatchShell`, `CompareSlider`, and `SessionProvider`.
4. Add `src/app/<slug>/page.tsx` and `src/app/<slug>/opengraph-image.tsx` using `createClearCutOgImage`.

Use [GitHub Discussions](https://github.com/IamGeniusORG/ClearCut/discussions) for new tool ideas and questions, and check issues labeled **`good first issue`** for scoped starter tasks. For vulnerabilities (including binary decoders or HTML/SVG sanitization), see [SECURITY.md](SECURITY.md).

---

## License & Third-Party Notices

ClearCut is released under the **GNU Affero General Public License v3.0 (AGPL-3.0)**—see [LICENSE](LICENSE). Full dependency, decoder, and pinned model checksum inventory lives in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

| Component | License | Loading Behavior & Pin |
| :--- | :--- | :--- |
| `@imgly/background-removal` | AGPL-3.0 | Lazy-loaded on `/remove-background` |
| `libheif-js` (via `heic-decode` ISC) | LGPL-3.0 | Lazy worker fallback on `/convert-to-jpg` when native HEIC decode fails |
| `realesr-general-x4v3.onnx` | BSD-3-Clause | Runtime lazy fetch on `/upscale` (4.65 MB, `Heliosoph/realesrgan-onnx` @ `488e5dda`, SHA-256 `09b757ac...b76fa4`) |
| `face_detection_yunet_2023mar.onnx` | MIT | Runtime lazy fetch on `/blur-face` (227 KB, `opencv/face_detection_yunet` @ `3cc26e7f`, SHA-256 `8f2383e4...52fa4`) |
| `migan_pipeline_v2.onnx` | MIT | Runtime lazy fetch on `/remove-watermark` (26.8 MB, `andraniksargsyan/migan` @ `1538c135`, SHA-256 `6f1f3530...8c40b`) |
| `onnxruntime-web`, `omggif`, `gifenc`, `utif2`, `ag-psd`, `upng-js`, `svgo`, `jszip`, `lucide-react` | MIT / ISC | Bundled / lazy-loaded inside worker chunks as needed |

---

<div align="center">
  <p>Built by <a href="https://github.com/IamGeniusORG">IamGeniusORG</a> · Free &amp; local-first image editing for everyone.</p>
</div>
