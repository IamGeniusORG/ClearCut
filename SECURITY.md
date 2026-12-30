# Security Policy

## Privacy Architecture

ClearCut is a **static-first, zero-upload** client-side image suite:
- User images are processed exclusively inside browser tabs and Web Workers.
- **Session History** and **"Send To..."** payloads live strictly in tab RAM and clear automatically on refresh or tab close.
- No server endpoints store, inspect, or relay user files.

## Reporting a Vulnerability

If you discover a security issue — especially involving:
- **HTML/SVG sanitization bypasses** in `/html-to-image` (preview iframe sandboxing or `<foreignObject>` export)
- **Binary decoder crashes or memory exhaustion** (HEIC, TIFF, PSD, GIF, PNG, SVG)
- **Supply-chain / model-integrity concerns** for lazily loaded Hugging Face ONNX weights

Please report it responsibly via GitHub's **Private Vulnerability Reporting** (Security tab on [`IamGeniusORG/ClearCut`](https://github.com/IamGeniusORG/ClearCut/security)) or email `tanmaydey005@gmail.com`. Please **do not** open a public issue with exploit details before a fix is available.

## Supported Versions

Only the latest code deployed from `main` at [https://clearcut-khaki.vercel.app/](https://clearcut-khaki.vercel.app/) receives security updates.
