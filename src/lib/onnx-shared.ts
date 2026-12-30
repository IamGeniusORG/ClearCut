import type { ComputeDevice } from "@/types/studio";

let configuredCpuLogging = false;
let configuredGpuLogging = false;

function setOrtErrorLogLevel(
  mod: typeof import("onnxruntime-web"),
  maxThreads = 1
) {
  const env = mod.default?.env ?? mod.env;
  if (env) {
    env.logLevel = "error";
    if (env.wasm) {
      env.wasm.numThreads = maxThreads;
    }
  }
}

/**
 * Suppresses harmless ONNX Runtime WebGPU/WASM C++ warnings (`[W:onnxruntime:...]`)
 * that Next.js Dev Overlay otherwise surfaces as Console Errors, and caps WASM
 * pthread pool size so multiple lazy AI workers cannot exhaust browser memory.
 * Safe to call on both main thread and inside Web Workers.
 */
export async function configureOnnxLogging(
  device: ComputeDevice,
  maxThreads = 1
): Promise<void> {
  if (!configuredCpuLogging) {
    try {
      setOrtErrorLogLevel(await import("onnxruntime-web"), maxThreads);
      configuredCpuLogging = true;
    } catch {
      // Ignore if CPU runtime is unavailable
    }
  }

  if (
    !configuredGpuLogging &&
    device === "gpu" &&
    typeof navigator !== "undefined" &&
    "gpu" in navigator
  ) {
    try {
      setOrtErrorLogLevel(await import("onnxruntime-web/webgpu"), maxThreads);
      configuredGpuLogging = true;
    } catch {
      // Ignore if WebGPU runtime is unavailable
    }
  }
}

export function isLikelyMobileDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const coarsePointer =
    window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(
    navigator.userAgent
  );
  return coarsePointer || mobileUa;
}

export function getPreferredComputeDevice(): ComputeDevice {
  // Mobile WebGPU drivers often stall on shader compilation; WASM CPU is faster and more reliable on phones
  return isLikelyMobileDevice() ? "cpu" : "gpu";
}

export interface FetchModelOptions {
  url: string;
  cacheName?: string;
  minBytes: number;
  expectedBytes?: number;
  onProgress?: (loadedBytes: number, totalBytes: number) => void;
}

/**
 * Lazily downloads an ONNX model binary with CORS-only anonymous credentials,
 * validates that the response is neither HTML nor a tiny Git LFS pointer,
 * and persists inside Cache API (wrapped safely for private browsing/quota errors).
 *
 * Integrity note: model URLs are pinned to immutable Hugging Face commit SHAs
 * and checked for minimum byte length, content-type, and LFS-pointer rejection;
 * expected SHA-256 digests are documented alongside each model constant and in
 * `THIRD_PARTY_NOTICES.md` (not re-hashed at runtime to avoid extra client CPU cost).
 */
export async function fetchModelWithProgress(
  options: FetchModelOptions
): Promise<ArrayBuffer> {
  const {
    url,
    cacheName = "clearcut-onnx-models-v1",
    minBytes,
    expectedBytes,
    onProgress,
  } = options;

  // Attempt Cache API hit first
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(url);
      if (cached) {
        const buf = await cached.arrayBuffer();
        if (buf.byteLength >= minBytes) {
          onProgress?.(buf.byteLength, buf.byteLength);
          return buf;
        }
      }
    } catch {
      // Private mode or Cache API unavailable — proceed with network fetch
    }
  }

  const response = await fetch(url, {
    mode: "cors",
    credentials: "omit",
  });

  if (!response.ok) {
    throw new Error(`Model download failed (HTTP ${response.status}).`);
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("text/html")) {
    throw new Error("Unexpected HTML response while downloading model weights.");
  }

  const headerTotal = Number(response.headers.get("content-length") ?? 0);
  const totalBytes = headerTotal > 0 ? headerTotal : (expectedBytes ?? 0);

  let buffer: ArrayBuffer;
  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.(loaded, totalBytes);
      }
    }

    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onProgress?.(buffer.byteLength, buffer.byteLength);
  }

  if (buffer.byteLength < minBytes) {
    throw new Error(
      `Downloaded model is unexpectedly small (${buffer.byteLength} bytes).`
    );
  }

  // Safely reject accidental Git LFS pointer text
  if (buffer.byteLength < 512) {
    const head = new TextDecoder().decode(buffer.slice(0, 64));
    if (head.includes("git-lfs")) {
      throw new Error("Model URL returned a Git LFS pointer instead of binary weights.");
    }
  }

  // Persist inside Cache API for subsequent offline-fast runs
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(cacheName);
      await cache.put(
        url,
        new Response(buffer.slice(0), {
          headers: { "Content-Type": "application/octet-stream" },
        })
      );
    } catch {
      // Ignore quota / private browsing errors
    }
  }

  return buffer;
}
