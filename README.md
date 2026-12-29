<div align="center">

<a href="https://clearcut-khaki.vercel.app/">
  <img src="src/app/icon.svg" alt="ClearCut Logo" width="76" height="76" />
</a>

<h1>ClearCut</h1>

<p><strong>Enter. Cut. Leave.</strong></p>

<p>
  A fast, privacy-first bulk image suite running directly in your browser—built with <strong>Next.js</strong>, <strong>Web Workers</strong>, and <strong>on-device AI</strong> for zero-sleep hosting on <strong>Vercel</strong>.
</p>

<p>
  <a href="https://clearcut-khaki.vercel.app/">
    <img src="https://img.shields.io/badge/Launch_ClearCut-Live_App-10b981?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch ClearCut Live App" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Inference-WebGPU%20%2F%20WASM-10b981?style=flat-square" alt="On-Device WebGPU and WASM" />
</p>

</div>

---

## Live Tools (Phase 1)

Use the live app immediately with no sign-up or installation: **[https://clearcut-khaki.vercel.app/](https://clearcut-khaki.vercel.app/)**

| Tool | Route | Capabilities |
| --- | --- | --- |
| **Remove background** | `/remove-background` | On-device AI cutouts, instant Transparent / Solid Color swap, PNG / WebP / JPG |
| **Compress IMAGE** | `/compress` | JPG / WebP quality compression, real PNG palette quantization (`upng-js`), SVG minification (`svgo`) |
| **Resize IMAGE** | `/resize` | Pixels vs. %, aspect-ratio lock, no-enlarge guard, presets, SVG `viewBox` preservation |
| **Rotate IMAGE** | `/rotate` | 90° CW/CCW, 180°, Flip H/V, **All / Landscape only / Portrait only** scope |
| **Watermark IMAGE** | `/watermark` | Text & logo overlays, 9-grid anchors, opacity, rotation, stroke, and tiled mode |

Every processed output joins shared in-memory **Session History**, so you can chain results straight between tools via **"Send To..."** (*Remove BG → Resize → Compress → Watermark → ZIP*) without downloading or re-uploading files.

---

## Why ClearCut?

- **Always Awake:** Static-first Next.js App Router architecture—no cold starts, no sleeping servers, and no upload size caps.
- **100% On-Device Privacy:** Images never leave your browser. Cutouts and **Session History** live strictly in tab memory and clear automatically when you refresh or close the tab.
- **Non-Blocking Workers:** Heavy AI inference and batch compression/resize/rotate/watermark tasks execute inside Web Workers with automatic main-thread fallbacks.

---

## Local Development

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

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Typecheck, prerender routes & OG images, and build for production |
| `npm run start` | Serve the production build locally |
| `npm run lint` | Run ESLint across the codebase |

---

## Documentation

Project tracking docs live under `docs/`:
- [`docs/architecture.md`](docs/architecture.md) — Modular suite design, `SessionProvider`, and worker boundaries
- [`docs/phases.md`](docs/phases.md) — Multi-phase rollout checklist (Phases 1–4)
- [`docs/design.md`](docs/design.md) — ClearCut design tokens and mobile interaction rules
- [`docs/rules.md`](docs/rules.md) — Engineering and licensing guardrails
- [`docs/memory.md`](docs/memory.md) — Repo metadata, dependency licenses, and browser caveats

---

## Licenses

- [`@imgly/background-removal`](https://github.com/imgly/background-removal-js) — **AGPL** (review before redistributing in proprietary commercial offerings)
- `onnxruntime-web`, `upng-js`, `svgo`, `jszip` (dual MIT/GPLv3; MIT selected) — **MIT**
- `lucide-react` — **ISC**
