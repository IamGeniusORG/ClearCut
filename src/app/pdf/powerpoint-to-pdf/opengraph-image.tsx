import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PowerPoint to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "PPTX to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Convert .pptx slide outlines into 16:9 widescreen PDFs locally.",
    pills: ["16:9 Slides","JSZip Parse","Zero Uploads"],
    previewFilename: "slides.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
