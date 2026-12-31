import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to PDF/A — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF OPTIMIZE",
    headlineStart: "PDF to ",
    headlineAccent: "PDF/A.",
    headlineEnd: "",
    subtitle: "Prepare PDFs for archival preservation with metadata and linearization.",
    pills: ["1B / 2B / 3B","qpdf Linearize","Zero Uploads"],
    previewFilename: "document_pdfa.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
