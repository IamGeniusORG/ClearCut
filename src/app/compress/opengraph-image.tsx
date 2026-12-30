import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Compress IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "OPTIMIZE",
    headlineStart: "Compress ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Shrink JPG, WebP, PNG, SVG, and animated GIF files locally with live % saved and Web Worker speed.",
    pills: ["PNG Quantize", "SVG & GIF Safe", "Zero Uploads"],
    previewFilename: "photo_compressed.webp",
    previewMeta: "-62% Smaller • Ready",
  });
}
