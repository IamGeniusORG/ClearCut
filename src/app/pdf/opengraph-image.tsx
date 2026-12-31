import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "ClearCut PDF Suite — Local-First Browser PDF Tools";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF SUITE",
    headlineStart: "Drop. ",
    headlineAccent: "Organize.",
    headlineEnd: " Done.",
    subtitle:
      "Fast, private PDF tools in your browser—merge, split, organize, rotate, number, watermark, and convert without uploads.",
    pills: ["8 Local PDF Tools", "pdf-lib • PDF.js", "Zero Uploads"],
    previewFilename: "document_ready.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
