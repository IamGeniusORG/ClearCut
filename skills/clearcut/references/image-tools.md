# ClearCut Image CLI Reference (`v3.0.0`)

## Available in CLI v3.0.0

| Command | Description | Output Suffix |
| --- | --- | --- |
| `clearcut image compress-svg <input.svg...> [options]` | Optimizes SVGs via SVGO (`multipass: true`) while preserving `viewBox` and never replacing input with a larger output. | `_compressed.svg` |

### Options

- `-o, --output <path>` — explicit output path (single input only)
- `--out-dir <dir>` — destination folder
- `--dry-run`, `--overwrite`, `--in-place`, `--json`

## Available in Browser Now (CLI v3.1+ / v3.2+)

Raster image ops (`sharp`) and on-device AI ops (`onnxruntime-node` / `@imgly/background-removal-node`) are planned for `v3.1.0` and `v3.2.0`. Until then, run them in the browser with zero uploads:

- **Optimize:** `/compress`, `/resize`, `/upscale` (AI)
- **Edit:** `/remove-background` (AI), `/crop`, `/rotate`, `/editor`, `/remove-watermark` (AI)
- **Create:** `/meme`
- **Convert:** `/convert-to-jpg` (includes lazy HEIC/TIFF/PSD), `/convert-from-jpg` (includes animated GIF builder), `/html-to-image`
- **Security:** `/watermark`, `/blur-face` (AI)

Base URL: `https://clearcut-khaki.vercel.app`
