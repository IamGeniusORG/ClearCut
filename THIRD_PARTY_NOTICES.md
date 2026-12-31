# Third-Party Notices

ClearCut is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`LICENSE`](LICENSE). It incorporates or lazily fetches the following third-party libraries, decoders, and AI model weights.

## Runtime & Build Dependencies (`package.json`)

| Package | Version | License | Notes |
| --- | --- | --- | --- |
| [`@imgly/background-removal`](https://github.com/imgly/background-removal-js) | `^1.7.0` | **AGPL-3.0** | On-device AI background segmentation for `/remove-background` |
| [`onnxruntime-web`](https://github.com/microsoft/onnxruntime) | `1.21.0` | **MIT** | Shared WebGPU / WASM inference runtime (`src/lib/onnx-shared.ts`) |
| [`jszip`](https://github.com/Stuk/jszip) | `^3.10.2` | **MIT** *(dual MIT/GPL-3.0; MIT chosen)* | Collision-safe batch ZIP export |
| [`upng-js`](https://github.com/photopea/UPNG.js) | `2.1.0` | **MIT** | Pure-JS PNG palette quantization in `/compress` |
| [`svgo`](https://github.com/svg/svgo) | `4.1.0` | **MIT** | Browser build (`svgo/browser`) SVG optimization in `/compress` |
| [`omggif`](https://github.com/deanm/omggif) | `1.0.10` | **MIT** | Pure-JS GIF89a reader with sub-frame disposal compositing |
| [`gifenc`](https://github.com/mattdesl/gifenc) | `1.0.3` | **MIT** | Pure-JS GIF89a encoder with `rgba4444` transparency support |
| [`utif2`](https://github.com/photopea/UTIF.js) | `4.1.0` | **MIT** | Lazy worker-only TIFF decoder in `/convert-to-jpg` |
| [`ag-psd`](https://github.com/Agamnentzar/ag-psd) | `34.4.1` | **MIT** | Lazy worker-only flat-composite PSD decoder in `/convert-to-jpg` |
| [`heic-decode`](https://github.com/catdad-experiments/heic-decode) | `2.1.0` | **ISC** | Lazy worker-only HEIC/HEIF wrapper around `libheif-js` |
| [`libheif-js`](https://github.com/strukturag/libheif) *(transitive)* | `1.23.7` | **LGPL-3.0** | Single-threaded WASM fallback loaded **only** in `convert.worker.ts` when native browser HEIC decoding fails (Safari decodes natively without downloading this WASM) |
| [`pdf-lib`](https://github.com/Hopding/pdf-lib) | `1.17.1` | **MIT** | Pure-JS client/worker PDF creation & manipulation for `/pdf/*` |
| [`pdfjs-dist`](https://github.com/mozilla/pdf.js) | `5.4.624` | **Apache-2.0** | Client-side PDF rendering with self-hosted same-origin `/pdf.worker.min.mjs` |
| [`@mssio/qpdf-wasm`](https://github.com/mssio/qpdf-wasm) | `1.1.0` | **Apache-2.0** | Unmodified qpdf 12.4.2 WASM loaded lazily from `/qpdf.wasm` for AES-256 protect, authorized unlock, lossless compression, and repair |
| [`tesseract.js`](https://github.com/naptha/tesseract.js) | `7.0.0` | **Apache-2.0** | Lazy browser OCR engine for `/pdf/ocr` (traineddata fetched on demand and cached in IndexedDB) |
| [`docx`](https://github.com/dolanmiu/docx) | `9.23.0` | **MIT** | Editable `.docx` generation in `/pdf/pdf-to-word` |
| [`pptxgenjs`](https://github.com/gitbrent/PptxGenJS) | `4.0.1` | **MIT** | Widescreen `.pptx` generation in `/pdf/pdf-to-powerpoint` |
| [`mammoth`](https://github.com/mwilliamson/mammoth.js) | `1.13.1` | **BSD-2-Clause** | `.docx` text extraction in `/pdf/word-to-pdf` |
| [`write-excel-file`](https://gitlab.com/catamphetamine/write-excel-file) | `4.1.24` | **MIT** | Browser `.xlsx` export in `/pdf/pdf-to-excel` |
| [`read-excel-file`](https://gitlab.com/catamphetamine/read-excel-file) | `9.3.35` | **MIT** | Browser `.xlsx` parsing in `/pdf/excel-to-pdf` |
| [`lucide-react`](https://github.com/lucide-icons/lucide) | `^1.79.0` | **ISC** | Icon set |
| [`next`](https://github.com/vercel/next.js), `react`, `react-dom`, `tailwindcss` | See `package.json` | **MIT** | App Router framework, UI runtime, and CSS engine |

## Lazily Fetched AI Model Weights (Not Bundled in Repo)

Models below are fetched directly from Hugging Face **only** when the user runs the respective tool and are cached in the browser Cache API. No image data leaves the browser.

| Model | Route | Source & Pinned Commit | SHA-256 | Size | License |
| --- | --- | --- | --- | --- | --- |
| **`realesr-general-x4v3.onnx`** *(Real-ESRGAN `SRVGGNetCompact`)* | `/upscale` | [`Heliosoph/realesrgan-onnx`](https://huggingface.co/Heliosoph/realesrgan-onnx) @ `488e5dda07333179f229a6205d92135eea4c25e9` *(third-party ONNX re-host of Tencent ARC Lab / Xintao Wang weights)* | `09b757accd747d7e423c1d352b3e8f23e77cc5742d04bae958d4eb8082b76fa4` | `4,871,181` B (~4.65 MB) | **BSD-3-Clause** |
| **`face_detection_yunet_2023mar.onnx`** *(OpenCV Zoo YuNet)* | `/blur-face` | [`opencv/face_detection_yunet`](https://huggingface.co/opencv/face_detection_yunet) @ `3cc26e7f1014a5ee5d74a42acee58bafc9d0a310` | `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4` | `232,589` B (~227 KB) | **MIT** |
| **`migan_pipeline_v2.onnx`** *(Picsart AI Research MI-GAN)* | `/remove-watermark` | [`andraniksargsyan/migan`](https://huggingface.co/andraniksargsyan/migan) @ `1538c135034b8cfe7a8472f34d09c8a5a45b17a7` *(Places2-trained research dataset terms noted upstream)* | `6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b` | `28,079,181` B (~26.8 MB) | **MIT** |

> Camera RAW (`DNG`/`CR2`/`NEF`/`ARW`) decoding is intentionally deferred — `libraw-wasm` is not included.

## CLI & Workspace Packages (`packages/core`, `packages/cli`)

- **`@clearcut/core`** (`AGPL-3.0`): Zero runtime dependencies; bundled directly into `clearcut-cli`'s `dist/core/` on build/prepack.
- **`clearcut-cli`** (`AGPL-3.0`): Adds zero new third-party dependencies beyond the audited libraries listed above (`@mssio/qpdf-wasm`, `docx`, `jszip`, `mammoth`, `pdf-lib`, `pdfjs-dist`, `read-excel-file`, `svgo`, `tesseract.js`, `write-excel-file`). Root `LICENSE` and `THIRD_PARTY_NOTICES.md` are synced into the published tarball during `prepack`.
- **`onnxruntime-web` pin:** Kept pinned at `1.21.0` to match `@imgly/background-removal@1.7.0` peer requirements.
