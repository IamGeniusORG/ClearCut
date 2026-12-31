import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Word to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "Word to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Convert .docx files into clean paginated PDFs locally via Mammoth.",
    pills: ["BSD Mammoth","Paginated PDF","Zero Uploads"],
    previewFilename: "document.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
