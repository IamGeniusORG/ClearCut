import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "HTML to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "HTML to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Convert sanitized local HTML snippets into paginated PDFs locally.",
    pills: ["Sanitized HTML","Print Sheet","Zero Uploads"],
    previewFilename: "clearcut_html.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
