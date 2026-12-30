import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Watermark IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "SECURITY",
    headlineStart: "Watermark ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Stamp text or logo overlays with 9-grid anchors, opacity, rotation, stroke, and tiled protection.",
    pills: ["Text & Logo", "9-Grid & Tiled", "Zero Uploads"],
    previewFilename: "photo_watermarked.png",
    previewMeta: "Tiled Brand • Ready",
  });
}
