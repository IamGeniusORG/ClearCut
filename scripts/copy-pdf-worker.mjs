import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const assets = [
  {
    src: resolve(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
    dest: resolve(root, "public/pdf.worker.min.mjs"),
    label: "pdf.worker.min.mjs",
  },
  {
    src: resolve(root, "node_modules/@mssio/qpdf-wasm/dist/wasm/qpdf.wasm"),
    dest: resolve(root, "public/qpdf.wasm"),
    label: "qpdf.wasm",
  },
];

for (const asset of assets) {
  if (!existsSync(asset.src)) {
    console.warn(`[copy-pdf-worker] Source not found: ${asset.src}`);
    continue;
  }
  mkdirSync(dirname(asset.dest), { recursive: true });
  copyFileSync(asset.src, asset.dest);
  console.log(`[copy-pdf-worker] Synced ${asset.label} -> public/${asset.label}`);
}
