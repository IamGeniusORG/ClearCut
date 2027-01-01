# ClearCut PDF CLI Reference (`v3.1.0`)

All 27 CLI-ready PDF commands run locally via `clearcut pdf <tool> <inputs...> [options]`. Pass `--json` for structured output and `--dry-run` to preview destination paths.

## Common Flags

- `-o, --output <path>` — explicit output path (single-output commands)
- `--out-dir <dir>` — destination folder (retains ClearCut suffixes)
- `--dry-run` — plan without writing files
- `--overwrite` / `--in-place` — opt in to replacing existing outputs
- `--offline` — block OCR downloads and BYO API calls
- `--json` — emit single JSON object on `stdout` (warnings on `stderr`)
- `--password-env <VAR>` / `--password-stdin` / `--password <pw>`

## CLI-Ready PDF Commands (27)

| Command | Flags & Defaults | Output Suffix |
| --- | --- | --- |
| `pdf merge` | `<a.pdf> <b.pdf> [...]` (≥ 2 inputs) | `_merged.pdf` |
| `pdf split` | `--mode ranges\|every\|extract-all`, `--ranges "1-3, 5"`, `--every <n>` | `_split.pdf` / `_part_N.pdf` / `_pN.pdf` |
| `pdf organize` | `--order "3, 1-2"` (1-based indices/ranges) | `_organized.pdf` |
| `pdf rotate` | `--angle 90\|180\|270` (default `90`), `--scope all\|odd\|even\|custom`, `--pages "1,3"` | `_rotated.pdf` |
| `pdf page-numbers` | `--position bottom-center\|bottom-left\|bottom-right\|top-center\|top-left\|top-right`, `--start 1`, `--size 10`, `--margin 28`, `--prefix`, `--suffix`, `--color "#333333"` | `_numbered.pdf` |
| `pdf watermark` | `--text "CONFIDENTIAL"`, `--opacity 0.25`, `--rotation -35`, `--size 42`, `--color "#666666"`, `--scope all\|odd\|even\|first\|custom`, `--pages` | `_watermarked.pdf` |
| `pdf crop` | `--top 0 --right 0 --bottom 0 --left 0` (points), `--scope`, `--pages` | `_cropped.pdf` |
| `pdf jpg-to-pdf` | `<img...>`, `--page-size fit\|a4\|letter` (default `a4`), `--margin 24` | `_images.pdf` |
| `pdf compress` | Lossless `qpdf` object-stream cleanup + keep-original safeguard | `_compressed.pdf` |
| `pdf repair` | Best-effort `qpdf` linearize/rebuild with `pdf-lib` fallback | `_repaired.pdf` |
| `pdf protect` | `--password-env <VAR>` (or stdin), `--owner-password-env`, `--bits 256\|128` | `_protected.pdf` |
| `pdf unlock` | `--password-env <VAR>` (or stdin) — requires valid password | `_unlocked.pdf` |
| `pdf pdf-to-pdfa` | `--part 1b\|2b\|3b` (default `2b`), `--title "..."` *(metadata prep + linearize only)* | `_pdfa.pdf` |
| `pdf forms` | Omit `--fields`/`--flatten` to list fields; pass `--fields '{"Name":"Ada"}'` and/or `--flatten` | `_filled.pdf` |
| `pdf pdf-to-markdown` | Extracts headings, lines, and page dividers locally via `pdfjs-dist/legacy` | `.md` |
| `pdf pdf-to-word` | Extracts text/page headings into editable DOCX | `.docx` |
| `pdf pdf-to-excel` | `--format xlsx\|csv` (default `xlsx`) | `.xlsx` / `.csv` |
| `pdf word-to-pdf` | Local DOCX text rendering via `mammoth` + `pdf-lib` | `.pdf` |
| `pdf powerpoint-to-pdf` | Local PPTX slide outline rendering via `jszip` + `pdf-lib` | `.pdf` |
| `pdf excel-to-pdf` | Local XLSX/CSV table rendering (landscape) | `.pdf` |
| `pdf pdf-to-jpg` | *(optional `@napi-rs/canvas`)* `--dpi 150`, `--format jpg\|png`, `--quality 88`, `--max-pages 50` | `_page_N.jpg` / `.png` |
| `pdf pdf-to-powerpoint` | *(optional `@napi-rs/canvas`)* `--dpi 150`, `--max-pages 50` | `.pptx` |
| `pdf redact` | *(optional `@napi-rs/canvas`)* `--boxes "x,y,w,h"` or `"page:x,y,w,h"` (`;` separated, `0..1` fractions or pt), `--dpi 150` (permanently flattens pages to rasters) | `_redacted.pdf` |
| `pdf summarize` | Offline TF extractive summary (`--max-sentences 5`); opt-in BYO API via `--endpoint` + `--api-key-env` + `--model` | `_summary.md` |
| `pdf translate` | Local extract by default; opt-in BYO API via `--endpoint` + `--api-key-env` + `--target <lang>` | `_translated_<lang>.txt` |
| `pdf ocr` | `--lang eng`, `--dpi 150`, `--max-pages 25` (images directly, scanned PDFs via optional `@napi-rs/canvas`) | `_ocr.txt` |
| `pdf workflow` | Auto-merges multiple inputs; `--steps "rotate90,page-numbers,watermark,compress,protect"` | `_workflow.pdf` |

## Web-Only Interactive PDF Tools (5)

These return exit code `4` in CLI with a direct browser link:

- **Interactive web-only:** `sign`, `edit`, `compare`, `scan`, `html-to-pdf` → `https://clearcut-khaki.vercel.app/pdf/<slug>`
