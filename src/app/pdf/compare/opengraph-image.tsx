import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Compare PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Compare ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Inspect two PDFs side by side with extracted text diffs locally.",
    pills: ["Side-by-Side","Text Diff","Zero Uploads"],
    previewFilename: "diff.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
