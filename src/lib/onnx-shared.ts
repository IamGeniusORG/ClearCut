import type { ComputeDevice } from "@/types/studio";

let configuredCpuLogging = false;
let configuredGpuLogging = false;

function setOrtErrorLogLevel(mod: typeof import("onnxruntime-web")) {
  const env = mod.default?.env ?? mod.env;
  if (env) {
    env.logLevel = "error";
  }
}

/**
 * Suppresses harmless ONNX Runtime WebGPU/WASM C++ warnings (`[W:onnxruntime:...]`)
 * that Next.js Dev Overlay otherwise surfaces as Console Errors.
 * Safe to call on both main thread and inside Web Workers.
 */
export async function configureOnnxLogging(device: ComputeDevice): Promise<void> {
  if (!configuredCpuLogging) {
    try {
      setOrtErrorLogLevel(await import("onnxruntime-web"));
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
      setOrtErrorLogLevel(await import("onnxruntime-web/webgpu"));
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
