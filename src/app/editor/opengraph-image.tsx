import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Photo editor — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "EDIT",
    headlineStart: "Photo ",
    headlineAccent: "Editor.",
    headlineEnd: "",
    subtitle:
      "Fine-tune lighting, filters, frames, vector shapes, and text overlays locally with full-resolution export.",
    pills: ["Filters & Frames", "Undo / Redo", "Zero Uploads"],
    previewFilename: "photo_edited.png",
    previewMeta: "Full Resolution • Ready",
  });
}
