import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "JPG to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "JPG to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Convert JPG, PNG, and WebP images into A4, Letter, or auto-sized PDFs locally.",
    pills: ["A4 / Letter / Auto", "Margins & Fit", "Zero Uploads"],
    previewFilename: "photos_images.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
