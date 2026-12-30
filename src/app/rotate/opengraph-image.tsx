import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Rotate IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "EDIT",
    headlineStart: "Rotate ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Rotate or flip photos and animated GIFs in bulk—filtering landscape or portrait images automatically.",
    pills: ["90° / 180° / Flip", "Scope Filters", "Zero Uploads"],
    previewFilename: "photo_rotated.png",
    previewMeta: "90° CW • Ready",
  });
}
