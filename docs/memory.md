# ClearCut Project Memory

- **Active repo path:** `C:\Users\IamTeddy\OneDrive\Desktop\IamGenius\AI TOOLS PROJECT`
- **GitHub remote:** `origin` is configured as `https://github.com/IamGeniusORG/BACKGROUND-REMOVER.git`, which redirects to `https://github.com/IamGeniusORG/ClearCut.git`.
- **Live Vercel URL:** `https://clearcut-khaki.vercel.app/`
- **Active feature branch:** `feat/multi-tool-suite` (branched from `main` at `4b87471`)
- **Known dependency licenses:**
  - `@imgly/background-removal` (`^1.7.0`) — **AGPL**
  - `onnxruntime-web` (`^1.21.0`) — MIT
  - `jszip` (`^3.10.2`) — MIT / GPLv3 dual (MIT chosen)
  - `lucide-react` (`^1.79.0`) — ISC
  - `upng-js` (`2.1.0`) & `@types/upng-js` (`2.1.5`) — MIT
  - `svgo` (`4.1.0`) — MIT (browser export: `svgo/browser`)
- **Known browser caveats:**
  - iOS Safari ignores `COEP: credentialless` (`crossOriginIsolated === false`), forcing single-threaded WASM inside the worker (still keeps main thread responsive).
  - iOS Safari `canvas.toBlob("image/webp")` silently returns PNG bytes; `resolveBlobFormat` guarantees the download extension matches actual blob MIME type.
  - Mobile WebGPU shader compilation can stall on first run; mobile defaults to WASM CPU (`isnet_quint8`).
