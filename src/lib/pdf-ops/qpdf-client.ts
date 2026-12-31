import { createQpdf, type Qpdf } from "@mssio/qpdf-wasm";

let qpdfPromise: Promise<Qpdf> | null = null;

/**
 * Lazily initializes unmodified qpdf 12.4.2 WASM loaded from the self-hosted
 * same-origin `/qpdf.wasm` asset synced via `scripts/copy-pdf-worker.mjs`.
 * Runs inline inside the browser main/worker context for Turbopack + COEP safety.
 */
export async function getQpdf(): Promise<Qpdf> {
  if (typeof window === "undefined") {
    throw new Error("qpdf WASM can only run in a browser context.");
  }
  if (!qpdfPromise) {
    qpdfPromise = createQpdf({
      wasmUrl: "/qpdf.wasm",
      inline: true,
    }).catch((err) => {
      qpdfPromise = null;
      throw err;
    });
  }
  return qpdfPromise;
}

export function terminateQpdf(): void {
  if (!qpdfPromise) return;
  qpdfPromise
    .then((q) => q.terminate())
    .catch(() => {});
  qpdfPromise = null;
}
