---
name: clearcut
description: Process local images and PDFs offline via ClearCut CLI (merge, split, compress, convert, protect, OCR, summarize).
license: AGPL-3.0
compatibility: Requires Node.js >= 20.9.0 and local shell access. Core tools run offline; OCR traineddata downloads once on first use unless --offline is set.
metadata:
  author: IamGeniusORG
  homepage: https://clearcut-khaki.vercel.app/
  repository: https://github.com/IamGeniusORG/ClearCut
---

# ClearCut — Local-First Image & PDF CLI

ClearCut processes files locally on disk with zero server uploads. Treat `clearcut` as a black box: prefer `--help` and `--json` over reading source files.

## Full Capabilities

- **PDF (Tier 1 + Tier 2):** merge, split, organize, rotate, page-numbers, watermark, crop, jpg-to-pdf, compress (lossless qpdf), repair, protect (AES-256/128), unlock (valid password), pdf-to-pdfa, forms, pdf-to-markdown, pdf-to-word, pdf-to-excel, word-to-pdf, powerpoint-to-pdf, excel-to-pdf, summarize, translate, ocr (images & scanned PDFs when `@napi-rs/canvas` is present), pdf-to-jpg, pdf-to-powerpoint, redact, workflow.
- **Image (SVGO + optional `sharp` raster):** compress (SVG + raster), compress-svg, resize, crop, rotate, convert-to-jpg, convert-from-jpg, watermark, meme, editor.
- **Web app only (interactive UI):** visual `pdf sign`, `pdf edit`, `pdf compare`, `pdf scan`, `pdf html-to-pdf`, `image html-to-image`, and AI tools (`remove-background`, `upscale`, `blur-face`, `remove-watermark` — planned v3.2.0 `@clearcut/ai`).

## Quick Start & Safe Defaults

1. **Inspect unknown files first:** `clearcut info path/to/file.pdf --json`
2. **List available tools:** `clearcut list` (compact human summary) or `clearcut list --ready --json` (agent manifest)
3. **Preview bulk writes:** pass `--dry-run` first. Overwrites are refused unless `--overwrite` or `--in-place` is set.
4. **Never leak passwords:** use `--password-env VAR` or `--password-stdin`.
5. **Respect `--offline`:** blocks first-run Tesseract `.traineddata` fetches and opt-in BYO LLM API calls.
6. **Web fallback:** if exit code `4` is returned (optional native dep missing or interactive-only tool), share the returned `https://clearcut-khaki.vercel.app/...` URL.

## Command Router

```text
clearcut info <file> [--json]
clearcut list [--ready] [--json]
clearcut pdf <tool> <inputs...> [options]
clearcut image <tool> <inputs...> [options]
```

### Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Runtime or processing error |
| `2` | Invalid flags or missing input |
| `3` | Password required or wrong password |
| `4` | Missing optional dependency (`sharp` / `@napi-rs/canvas`), web-only tool, or blocked by `--offline` |
| `5` | Output already exists (pass `--overwrite` or `-o <path>`) |

## References (Read Only What You Need)

- [references/pdf-tools.md](./references/pdf-tools.md) — Flags, defaults, and suffixes for all CLI PDF commands.
- [references/image-tools.md](./references/image-tools.md) — Flags, defaults, and suffixes for SVG and `sharp` raster image commands.
- [references/workflows.md](./references/workflows.md) — Multi-step chained recipes.
- [references/caveats.md](./references/caveats.md) — Honest limits, optional dep behavior, and network policy.
