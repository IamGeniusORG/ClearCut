import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Convert from JPG & Animated GIF Builder — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "CONVERT",
    headlineStart: "JPG to PNG, ",
    headlineAccent: "GIF.",
    headlineEnd: "",
    subtitle:
      "Batch convert JPG/PNG/WebP to PNG, WebP, or GIF—or build looping animated GIFs right in your browser.",
    pills: ["PNG • WebP • GIF", "Animated GIF Maker", "Zero Uploads"],
    previewFilename: "clearcut_animated.gif",
    previewMeta: "Multi-frame GIF • Ready",
  });
}
