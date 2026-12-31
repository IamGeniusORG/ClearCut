# ClearCut Honest Limits & Caveats

- **Network Policy:** Core PDF/SVG commands make zero outbound requests. Only two opt-in flows touch the network (both blocked by `--offline`):
  1. First-run Tesseract `.traineddata` download during `pdf ocr` (cached under `~/.cache/clearcut/tessdata` or `%LOCALAPPDATA%\clearcut\tessdata`).
  2. Explicit `--endpoint` + `--api-key-env` BYO OpenAI-compatible API calls in `pdf summarize` and `pdf translate` (must use HTTPS, or HTTP strictly on `localhost` / `127.0.0.1`).
- **`pdf pdf-to-pdfa`:** Performs archival catalog metadata prep and `qpdf` linearization only. Strict ISO 19005 conformance requires external Ghostscript/veraPDF validation.
- **Office ↔ PDF (`word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, `pdf-to-word`, `pdf-to-excel`):** Local text, outline, and table rendering only. Complex styling/charts require LibreOffice.
- **`pdf compress` (CLI):** Uses lossless `qpdf` object-stream cleanup with a keep-original safeguard if output is not smaller. For rasterized DPI/quality compression, use `https://clearcut-khaki.vercel.app/pdf/compress`.
- **`pdf ocr` (CLI v3.0.0):** Processes image inputs directly (`PNG`, `JPG`, `WebP`, `TIFF`). For scanned multi-page PDFs, use `https://clearcut-khaki.vercel.app/pdf/ocr` until Tier 2 rasterization lands in v3.1.0.
- **`pdf unlock`:** Requires the valid password (never cracks passwords).
- **Visual signatures (`pdf-sign`):** Visual overlay placement only — not cryptographic X.509 certificate signing.
- **HTML to IMAGE / HTML to PDF:** Sanitized local snippets only; arbitrary external URLs are blocked by browser CORS.
- **Camera RAW (`DNG`/`CR2`/`NEF`/`ARW`):** Intentionally deferred (input size, mobile RAM, and extra licensing).
