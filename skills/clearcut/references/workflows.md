# Common ClearCut CLI Workflows

## 1. Merge, Compress, and Password-Protect a Client Packet

```bash
# Step 1: Check inputs
clearcut info q1.pdf --json
clearcut info q2.pdf --json

# Step 2: Run the chained pipeline safely using an env var password
PDF_PASSWORD="your-strong-password" clearcut pdf workflow q1.pdf q2.pdf \
  --steps "page-numbers,compress,protect" \
  --password-env PDF_PASSWORD \
  -o packet_final.pdf --json
```

PowerShell 5.1:

```powershell
$env:PDF_PASSWORD = "your-strong-password"
clearcut pdf workflow q1.pdf q2.pdf --steps "page-numbers,compress,protect" --password-env PDF_PASSWORD -o packet_final.pdf --json
Remove-Item Env:PDF_PASSWORD
```

## 2. Bulk-Optimize Brand SVGs Without Overwriting

```bash
clearcut image compress-svg assets/*.svg --out-dir ./dist/icons --dry-run --json
clearcut image compress-svg assets/*.svg --out-dir ./dist/icons --json
```

## 3. Extract a Clean Markdown Summary From a Report

```bash
clearcut pdf pdf-to-markdown report.pdf -o report.md --json
clearcut pdf summarize report.pdf --max-sentences 6 -o report_summary.md --json
```

## 4. Split Specific Chapters From a PDF

```bash
clearcut pdf split handbook.pdf --mode ranges --ranges "1-3, 5, 7-8" --out-dir ./chapters --json
```
