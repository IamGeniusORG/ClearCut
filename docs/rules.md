# ClearCut Engineering Rules

1. **Local-first only:** No backend uploads, no paid APIs, no `localStorage`/`IndexedDB` image persistence.
2. **Never regress Remove Background:** Preserve mobile defaults (`isnet_quint8` + WASM CPU), WebGPU→CPU fallback, `WeakMap` composite cache, `recomputeVersionRef`, `autoFilledForJpgRef`, and `resolveBlobFormat`.
3. **Own your `blob:` URLs:** Only `SessionProvider` may revoke `SessionHistory` URLs. Tool workspaces hand off raw `File`/`Blob` objects via `sendToTool` and `addHistoryItem`.
4. **Keep heavy deps lazy:** Dynamic-import `upng-js`, `svgo/browser`, `@imgly/background-removal`, and `onnxruntime-web` inside workers/routes only.
5. **Preserve `viewBox` on SVG ops:** Never strip `viewBox` during compression or resizing.
6. **Worker-safe parsing:** Avoid `DOMParser` and `document.fonts` inside Web Workers. Always include safe main-thread fallbacks.
7. **License check before install:** Prefer MIT / Apache-2.0 / BSD; note AGPL explicitly (`@imgly/background-removal`).
8. **Zero dead UI:** Do not ship stubbed controls or links to unbuilt routes.
9. **Required checks per phase:** `npx tsc --noEmit`, `npm run lint`, `npm run build` must all pass.
10. **Do not touch `AGENTS.md`:** Maintained by Next.js.
