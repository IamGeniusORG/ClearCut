import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Crop IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "EDIT",
    headlineStart: "Crop ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Visual drag-handle cropper with aspect presets, rule-of-thirds, GIF frame support, and batch aspect crops.",
    pills: ["1:1 • 4:5 • 16:9", "Animated GIF Safe", "Zero Uploads"],
    previewFilename: "photo_cropped.png",
    previewMeta: "Natural Pixel Crop • Ready",
  });
}
