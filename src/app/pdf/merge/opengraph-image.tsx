import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Merge PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF ORGANIZE",
    headlineStart: "Merge ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Combine multiple PDFs in custom drag-and-drop order locally in a Web Worker.",
    pills: ["Drag & Reorder", "Local Worker", "Zero Uploads"],
    previewFilename: "merged_output.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
