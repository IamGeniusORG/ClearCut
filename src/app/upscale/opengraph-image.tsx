import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Upscale Image — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "AI",
    headlineStart: "Upscale ",
    headlineAccent: "Image.",
    headlineEnd: "",
    subtitle:
      "Enlarge photos 2× or 4× locally with tiled Real-ESRGAN ONNX super-resolution and instant bicubic fallback.",
    pills: ["2× & 4× Scale", "Tiled WebGPU/WASM", "Zero Uploads"],
    previewFilename: "photo_upscaled.png",
    previewMeta: "4K Safety Capped • Ready",
  });
}
