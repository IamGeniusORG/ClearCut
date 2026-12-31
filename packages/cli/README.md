# clearcut-cli

Local-first, offline-capable CLI for **ClearCut**'s Tier 1 PDF and SVG tools — built for developers, scripts, and AI coding agents.

- **License:** GNU AGPL-3.0
- **Node.js:** `>= 20.9.0`
- **Web app:** https://clearcut-khaki.vercel.app/ (`/image` · `/pdf`)

## Usage

```bash
clearcut info document.pdf --json
clearcut list --json
clearcut pdf merge a.pdf b.pdf -o merged.pdf --json
clearcut pdf compress packet.pdf --dry-run
clearcut pdf protect packet.pdf --password-env PDF_PW
clearcut image compress-svg logo.svg --out-dir ./dist
```

## Safety Defaults & Exit Codes

- Refuses overwrites unless `--overwrite` or `--in-place` is passed.
- Atomic temp-file write + rename prevents corrupt partial outputs.
- Zero interactive prompts when `stdin`/`stdout` are non-TTY.
- `--offline` blocks first-run Tesseract downloads and BYO LLM endpoints.
- Exit codes: `0` ok · `1` runtime error · `2` usage error · `3` password error · `4` missing tier/pack or offline block · `5` output exists.
