import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Repair PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF OPTIMIZE",
    headlineStart: "Repair ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Best-effort PDF recovery rebuilding xref tables with qpdf & pdf-lib.",
    pills: ["qpdf 12.4.2","pdf-lib Fallback","Zero Uploads"],
    previewFilename: "repaired.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
