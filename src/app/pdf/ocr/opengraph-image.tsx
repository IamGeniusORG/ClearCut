import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "OCR PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF OPTIMIZE",
    headlineStart: "OCR ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Convert scanned PDFs into searchable PDFs locally with Tesseract.js.",
    pills: ["Tesseract.js","Multi-Language","Zero Uploads"],
    previewFilename: "document_ocr.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
