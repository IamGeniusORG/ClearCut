# Contributing to ClearCut

Thanks for helping improve ClearCut! Every contribution should preserve our core promise: **fast, private, zero-upload bulk image tools running strictly in the browser.**

## Local Setup

- **Prerequisites:** Node.js **20+** and `npm`

```bash
git clone https://github.com/IamGeniusORG/ClearCut.git
cd ClearCut
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Required Checks Before Opening a PR

```bash
npx tsc --noEmit
npm run lint
npm run build
```

All three must exit cleanly with **zero errors and zero warnings**.

## Adding a New Tool

1. Register the tool metadata in [`src/lib/tools-registry.ts`](src/lib/tools-registry.ts) (route slug, category, accepted MIME types, icon key, and unique filename suffix).
2. Add the suffix to `KNOWN_CLEARCUT_SUFFIXES` in [`src/lib/zip-export.ts`](src/lib/zip-export.ts) so chained **"Send To..."** exports never accumulate double suffixes.
3. Add a Lucide icon case in [`src/components/ToolHubGrid.tsx`](src/components/ToolHubGrid.tsx).
4. Create the tool workspace under `src/components/tools/`, route page `src/app/<slug>/page.tsx`, and social preview `src/app/<slug>/opengraph-image.tsx` using `createClearCutOgImage`.
5. Keep heavy WASM decoders, encoders, or ONNX models lazily imported inside dedicated Web Workers under `src/workers/` so `/` stays fast.

## Non-Negotiable Engineering Rules

- **Local-first & zero-upload:** Do not add backend storage, paid APIs, analytics trackers, or external hotlinked image assets.
- **Strict `blob:` URL ownership:** Never revoke object URLs owned by `SessionProvider` when unmounting a tool route.
- **License hygiene:** Verify both code **and** model-weight licenses before adding any dependency or external ONNX model. Document new additions in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- **Respect `COOP` / `COEP: credentialless`:** Confirm external fetches use `{ mode: "cors", credentials: "omit" }` and never taint canvas exports.
- **Keep `AGENTS.md` untouched** (auto-managed by Next.js).

## License

By contributing, you agree that your contributions will be licensed under **GNU AGPL-3.0** (`LICENSE`).
