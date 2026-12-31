import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { AssetResolver, CoreAssetKey, ModelCache } from "../../core/dist/index.js";
import { getCacheDir } from "./io.js";

const require = createRequire(import.meta.url);

function resolvePackageRoot(pkgJsonSpecifier: string): string {
  return dirname(require.resolve(pkgJsonSpecifier));
}

export const nodeAssetResolver: AssetResolver = {
  resolve(asset: CoreAssetKey): string {
    switch (asset) {
      case "qpdf-wasm": {
        const pkgDir = resolvePackageRoot("@mssio/qpdf-wasm/package.json");
        const candidates = [
          join(pkgDir, "dist", "wasm", "qpdf.wasm"),
          join(pkgDir, "dist", "qpdf.wasm"),
          join(pkgDir, "qpdf.wasm"),
        ];
        const found = candidates.find((p) => existsSync(p));
        if (!found) {
          throw new Error(`Could not locate qpdf.wasm inside ${pkgDir}.`);
        }
        return found;
      }
      case "pdf-worker": {
        const pkgDir = resolvePackageRoot("pdfjs-dist/package.json");
        return join(pkgDir, "legacy", "build", "pdf.worker.mjs");
      }
      case "pdfjs-cmaps": {
        const pkgDir = resolvePackageRoot("pdfjs-dist/package.json");
        return join(pkgDir, "cmaps") + "/";
      }
      case "pdfjs-fonts": {
        const pkgDir = resolvePackageRoot("pdfjs-dist/package.json");
        return join(pkgDir, "standard_fonts") + "/";
      }
      case "pdfjs-wasm": {
        const pkgDir = resolvePackageRoot("pdfjs-dist/package.json");
        return join(pkgDir, "wasm") + "/";
      }
    }
  },
};

export const nodeModelCache: ModelCache = {
  async get(key: string): Promise<Uint8Array | null> {
    const safeKey = key.replace(/[^a-zA-Z0-9._-]/g, "_");
    const file = join(getCacheDir(), safeKey);
    if (!existsSync(file)) return null;
    return new Uint8Array(readFileSync(file));
  },
  async set(key: string, data: Uint8Array): Promise<void> {
    const dir = getCacheDir();
    mkdirSync(dir, { recursive: true });
    const safeKey = key.replace(/[^a-zA-Z0-9._-]/g, "_");
    writeFileSync(join(dir, safeKey), data);
  },
};

type QpdfInstance = Awaited<ReturnType<typeof import("@mssio/qpdf-wasm").createQpdf>>;
let qpdfPromise: Promise<QpdfInstance> | null = null;

export async function getNodeQpdf(): Promise<QpdfInstance> {
  if (!qpdfPromise) {
    const { createQpdf } = await import("@mssio/qpdf-wasm");
    const wasmPath = nodeAssetResolver.resolve("qpdf-wasm");
    qpdfPromise = createQpdf({
      wasmUrl: pathToFileURL(wasmPath),
      inline: true,
    }).catch((err) => {
      qpdfPromise = null;
      throw err;
    });
  }
  return qpdfPromise;
}

export async function terminateNodeQpdf(): Promise<void> {
  if (!qpdfPromise) return;
  try {
    const instance = await qpdfPromise;
    await instance.terminate();
  } catch {
    // Ignore cleanup errors
  } finally {
    qpdfPromise = null;
  }
}

export async function loadNodePdfJs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const workerPath = nodeAssetResolver.resolve("pdf-worker");
  if (existsSync(workerPath)) {
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
  }
  return {
    pdfjs,
    cMapUrl: nodeAssetResolver.resolve("pdfjs-cmaps"),
    standardFontDataUrl: nodeAssetResolver.resolve("pdfjs-fonts"),
    wasmUrl: nodeAssetResolver.resolve("pdfjs-wasm"),
  };
}
