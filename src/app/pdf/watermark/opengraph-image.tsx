import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Watermark PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Watermark ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Overlay text or logo images across PDF pages with 9-grid anchors or diagonal tiling.",
    pills: ["Text & Logo", "Tiled Grid", "Zero Uploads"],
    previewFilename: "watermarked.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
