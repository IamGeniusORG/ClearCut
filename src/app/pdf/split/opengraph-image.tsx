import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Split PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF ORGANIZE",
    headlineStart: "Split ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Extract page ranges, fixed intervals, or single pages into one clean ZIP archive.",
    pills: ["Ranges & Intervals", "ZIP Export", "Zero Uploads"],
    previewFilename: "document_split.zip",
    previewMeta: "PDF Suite • Ready",
  });
}
