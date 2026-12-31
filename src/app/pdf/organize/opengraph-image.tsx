import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Organize PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF ORGANIZE",
    headlineStart: "Organize ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Reorder, rotate, duplicate, and delete PDF pages using live lazy thumbnails.",
    pills: ["Drag & Arrows", "Rotate / Duplicate", "Zero Uploads"],
    previewFilename: "organized.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
