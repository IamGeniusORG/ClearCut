import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Page numbers — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Page ",
    headlineAccent: "numbers.",
    headlineEnd: "",
    subtitle:
      "Stamp custom page numbering positions, formats, fonts, and margins locally in your browser.",
    pills: ["6 Anchors", "Custom Formats", "Zero Uploads"],
    previewFilename: "document_numbered.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
