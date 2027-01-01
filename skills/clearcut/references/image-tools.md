# ClearCut Image CLI Reference (`v3.1.0`)

Raster image commands use `sharp` (installed via `optionalDependencies`). If `sharp` is unavailable on a platform, commands exit with code `4` and a direct browser link. `compress-svg` runs with zero native dependencies.

## Common Options

- `-o, --output <path>` — explicit output path (single input only)
- `--out-dir <dir>` — destination folder
- `--dry-run`, `--overwrite`, `--in-place`, `--json`

## CLI-Ready Image Commands (9 + `compress-svg`)

| Command | Flags & Defaults | Output Suffix |
| --- | --- | --- |
| `image compress-svg` | `<input.svg...>` (SVGO `multipass`, preserves `viewBox`, keep-original safeguard) | `_compressed.svg` |
| `image compress` | Auto-routes SVG→SVGO, raster→`sharp`; `--quality 80` + keep-original safeguard | `_compressed.<ext>` |
| `image resize` | `--width <px>`, `--height <px>`, `--percent <1-1000>`, `--fit inside\|cover\|contain\|fill` | `_resized.<ext>` |
| `image crop` | `--left`, `--top`, `--width`, `--height` or centered `--aspect 1:1\|16:9\|4:5` | `_cropped.<ext>` |
| `image rotate` | `--angle 90` (default), `--flip-h`, `--flip-v` | `_rotated.<ext>` |
| `image convert-to-jpg` | `--quality 85`, `--background "#ffffff"` (alpha matte flatten) | `_to_jpg.jpg` |
| `image convert-from-jpg` | `--format png\|webp\|gif\|avif\|tiff` (default `webp`), `--quality 85` | `_from_jpg.<fmt>` |
| `image watermark` | `--text "..."` or `--image <logo>`, `--position center\|top-left\|top-right\|bottom-left\|bottom-right\|tiled`, `--opacity 0.35`, `--size`, `--color` | `_watermarked.<ext>` |
| `image meme` | `--top "..."`, `--bottom "..."` (high-contrast Impact SVG overlay) | `_meme.<ext>` |
| `image editor` | `--brightness`, `--contrast`, `--saturation`, `--grayscale`, `--blur`, `--sharpen` | `_edited.<ext>` |

## Browser / On-Device AI Only (5)

These return exit code `4` in CLI with a direct browser link:

- **On-device AI:** `upscale`, `remove-background`, `blur-face`, `remove-watermark`
- **Interactive web-only:** `html-to-image`

Base URL: `https://clearcut-khaki.vercel.app`
