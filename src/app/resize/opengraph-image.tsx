import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Resize IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "OPTIMIZE",
    headlineStart: "Resize ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Scale JPG, PNG, WebP, SVG, and animated GIFs by pixels or percentage with aspect-ratio lock.",
    pills: ["Pixels & %", "SVG & GIF Safe", "Zero Uploads"],
    previewFilename: "banner_resized.png",
    previewMeta: "1200 × 630 • Ready",
  });
}
