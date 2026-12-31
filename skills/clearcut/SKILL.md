---
name: clearcut
description: Process, compress, resize, convert, merge, split, rotate, watermark, crop, repair, encrypt, unlock, OCR, summarize, and extract local images and PDFs offline using ClearCut CLI (`clearcut`). Use when a user asks to merge or split PDFs, compress PDFs or SVGs, convert PDFs to/from Word, Excel, PowerPoint, or Markdown, password-protect or unlock PDFs, run OCR on images, or batch-process documents locally without uploading them.
license: AGPL-3.0
compatibility: Requires Node.js >= 20.9.0 and local shell access. Core tools run offline; OCR traineddata downloads once on first use unless --offline is set (CLI v3.0.0 pdf ocr accepts image inputs only).
metadata:
  author: IamGeniusORG
  homepage: https://clearcut-khaki.vercel.app/
  repository: https://github.com/IamGeniusORG/ClearCut
---

# ClearCut — Local-First Image & PDF CLI

ClearCut processes files locally on disk with zero server uploads. Treat `clearcut` as a black box: prefer `--help` and `--json` over reading source files.

## Quick Start & Safe Defaults

1. **Inspect unknown files first:**
   ```bash
   clearcut info path/to/file.pdf --json
   ```
   Check `encrypted`, `pages`, `bytes`, and `mimeType` before choosing a command.
2. **List available tools and tiers:**
   ```bash
   clearcut list --json
   ```
3. **Preview before writing bulk outputs:** pass `--dry-run` first. ClearCut refuses to overwrite existing files unless `--overwrite` or `--in-place` is explicitly set.
4. **Never leak secrets into shell history:** use `--password-env VAR` or `--password-stdin` for `protect`, `unlock`, or `workflow` protection steps.
5. **Respect privacy flags:** pass `--offline` whenever network calls must be blocked (blocks first-run Tesseract `.traineddata` fetches and opt-in BYO LLM API calls). Never send user files to an external LLM endpoint without explicit user opt-in.
6. **Know when to suggest the web app:** for interactive visual signing, manual redaction/watermark brushing, camera scanning, visual side-by-side comparison, or Tier 2/AI image tools not yet in CLI v3.0.0, give the user the exact URL (`https://clearcut-khaki.vercel.app/...`).

## Command Router

```text
clearcut info <file> [--json]
clearcut list [--json]
clearcut pdf <tool> <inputs...> [options]
clearcut image compress-svg <input.svg...> [options]
```

### Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Runtime or processing error |
| `2` | Invalid flags or missing input |
| `3` | Password required or wrong password |
| `4` | Tool requires browser UI / v3.1+ raster pack, or blocked by `--offline` |
| `5` | Output already exists (pass `--overwrite` or `-o <path>`) |

## References (Read Only What You Need)

- [references/pdf-tools.md](./references/pdf-tools.md) — Read when invoking any `clearcut pdf <tool>` command (flags, defaults, suffixes).
- [references/image-tools.md](./references/image-tools.md) — Read when optimizing SVGs or asked for raster/AI image operations (CLI v3.0 vs. web app routes).
- [references/workflows.md](./references/workflows.md) — Read when chaining multiple steps (e.g., merge → compress → protect, OCR, or bulk SVG optimization).
- [references/caveats.md](./references/caveats.md) — Read when checking honest limits (`pdf-to-pdfa`, local Office rendering, OCR scope, visual-only sign, password handling, network policy).
